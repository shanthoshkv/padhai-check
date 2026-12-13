import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ProgressChart } from "../chart";
import { buildClass, CLASSES } from "../classes";
import { READ_LANGS } from "../langs";
import { ASER_LEVELS, aserLevel, nipunTarget } from "../score/aser";
import { summarizeClass, validateSummary, type ClassSummary } from "../score/school";
import type { Attempt, DB, Student } from "../types";
import { DIAGNOSIS_NAME, LEVEL_NAME } from "../types";

/** What to print: one student id, the whole class, or classes side by side. */
export type PdfWhat = { kind: "student"; id: string } | { kind: "class" } | { kind: "compare" };

const DAY = 864e5;
const ADVICE: Record<string, string> = {
  decoding: "Sound out akshara and syllables for 10 minutes a day, then re-read the missed words.",
  speed: "Re-read the same short passage three times and note the time each round.",
  phrasing: "Echo reading: the adult reads one sentence with pauses, the child repeats it.",
  comprehension: "After each paragraph ask who, what and why, and let the child retell it.",
};

const date = (at: string | number) => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const pct = (x: number) => `${Math.round(x * 100)}%`;
const langName = (id: string) => READ_LANGS.find((l) => l.id === id)?.label ?? id;
const mean = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0);
const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

const checksOf = (db: DB, id: string) =>
  db.attempts.filter((a) => a.studentId === id && a.source !== "practice" && !a.unclear).sort((a, b) => +new Date(a.at) - +new Date(b.at));

function statusOf(last: Attempt | undefined, target: number) {
  if (!last) return "Not checked";
  return last.wcpm >= target ? "On target" : "Needs help";
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <p className="pdf-none">None recorded.</p>;
  return (
    <table>
      <thead>
        <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

function Head({ db, title }: { db: DB; title: string }) {
  const m = db.meta;
  return (
    <header>
      <p className="pdf-brand">Padhai Check · Reading report</p>
      <h1>{title}</h1>
      <p>
        {[m?.school || "School not set", `Class ${m?.className || "3B"}`, `Grade ${m?.grade ?? 3}`, m?.teacher && `Teacher: ${m.teacher}`, m?.udise && `UDISE ${m.udise}`, `Printed ${date(Date.now())}`].filter(Boolean).join("  ·  ")}
      </p>
    </header>
  );
}

function Notes() {
  return (
    <footer>
      <h3>How to read this report</h3>
      <p>WCPM means words read correctly per minute. Accuracy is the share of attempted words read correctly. The target is the NIPUN Bharat fluency figure for the class grade.</p>
      <p>Speed from live browser speech recognition is approximate. Scores support the teacher's judgement and do not replace it.</p>
    </footer>
  );
}

function StudentSection({ db, student }: { db: DB; student: Student }) {
  const target = nipunTarget(db.meta?.grade);
  const checks = checksOf(db, student.id);
  const first = checks[0];
  const last = checks.at(-1);
  const prev = checks.at(-2);
  const all = db.attempts.filter((a) => a.studentId === student.id).sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const detail = [...checks].reverse().find((a) => a.alignment.length);
  const passage = db.passages.find((p) => p.id === detail?.passageId);
  const wrong = (detail?.alignment ?? []).filter((t) => (t.teacherStatus ?? t.status) !== "correct");
  const notes = db.notes.filter((n) => n.studentId === student.id);
  const practices = db.practices.filter((p) => p.studentId === student.id);
  const visits = db.visits.filter((v) => v.studentId === student.id);
  const absences = db.absences.filter((v) => v.studentId === student.id);
  const practise = [...new Set(all.map((a) => a.practiceWord).filter(Boolean))].slice(0, 12);
  return (
    <section>
      <h2 lang={student.lang}>{student.name}</h2>
      <h3>1. Summary</h3>
      <Table
        head={["Measure", "Value"]}
        rows={[
          ["Reading language", langName(student.lang)],
          ["Status", statusOf(last, target)],
          ["Latest speed", last ? `${Math.round(last.wcpm)} WCPM (target ${target})` : "-"],
          ["Latest accuracy", last ? pct(last.accuracy) : "-"],
          ["Reading level (ASER)", last ? aserLevel(last.levelAssigned, last.accuracy) : "-"],
          ["Main need", last?.diagnosis ? DIAGNOSIS_NAME[last.diagnosis] : "-"],
          ["Change since last check", last && prev ? `${signed(Math.round(last.wcpm - prev.wcpm))} WCPM` : "-"],
          ["Change since first check", last && first && checks.length > 1 ? `${signed(Math.round(last.wcpm - first.wcpm))} WCPM since ${date(first.at)}` : "-"],
          ["Best / average speed", last ? `${Math.round(Math.max(...checks.map((a) => a.wcpm)))} / ${mean(checks.map((a) => a.wcpm))} WCPM` : "-"],
          ["Number of checks", String(checks.length)],
        ]}
      />
      {checks.length ? (
        <>
          <h3>2. Progress graph (last 10 checks)</h3>
          <div className="pdf-chart">
            <ProgressChart points={checks.slice(-10).map((a) => ({ at: a.at, wcpm: a.wcpm, label: "" }))} target={target} />
          </div>
        </>
      ) : null}
      <h3>3. Every check, newest first</h3>
      <Table
        head={["Date", "Type", "WCPM", "Accuracy", "Words right", "Pauses at stops", "Hesitations", "Understanding", "Level", "Need", "Note"]}
        rows={all.map((a) => {
          const typed = a.passageId === "manual";
          return [
            date(a.at),
            a.unclear ? "Unclear audio" : typed ? "Typed in" : a.source === "practice" ? "Practice" : "Check",
            Math.round(a.wcpm),
            pct(a.accuracy),
            typed ? "-" : `${a.correctWords}/${a.reached}`,
            typed ? "-" : `${a.punctuation.hit}/${a.punctuation.total}`,
            typed ? "-" : a.hesitations,
            a.comprehension === null ? "-" : pct(a.comprehension),
            typed ? "-" : LEVEL_NAME[a.levelAssigned],
            a.diagnosis ? DIAGNOSIS_NAME[a.diagnosis] : "-",
            a.note ?? "-",
          ];
        })}
      />
      <h3>4. Latest reading, word by word</h3>
      {detail ? (
        <>
          <p>{date(detail.at)}{passage ? ` · ${passage.title}` : ""}</p>
          <p className="pdf-words" lang={student.lang}>
            {detail.alignment.map((t, i) => {
              const status = t.teacherStatus ?? t.status;
              return <span key={i} className={status === "correct" ? "" : "pdf-bad"}>{t.word}{t.punct} </span>;
            })}
          </p>
          <Table head={["Word in passage", "What happened", "Heard"]} rows={wrong.map((t) => [t.word, t.teacherStatus ?? t.status, t.heard ?? "-"])} />
        </>
      ) : <p className="pdf-none">No word-level recording yet.</p>}
      <h3>5. What to do next</h3>
      <p>{last?.diagnosis ? ADVICE[last.diagnosis] : last ? "Continue daily reading aloud with a slightly harder passage." : "Run a first reading check."}</p>
      <p>Problem sounds: {student.problemSounds.join(", ") || "none noted"}.</p>
      <p>Words to practise: {practise.join(", ") || "none yet"}.</p>
      <h3>6. Teacher notes</h3>
      <Table head={["Date", "Note", "Sounds"]} rows={notes.map((n) => [date(n.at), n.text, n.sounds.join(", ") || "-"])} />
      <h3>7. Practice sessions</h3>
      <Table head={["Date", "Focus", "Result"]} rows={practices.map((p) => [date(p.at), DIAGNOSIS_NAME[p.mode], p.summary])} />
      <h3>8. Attendance and one-to-one time</h3>
      <p>Sat together: {visits.map((v) => date(v.at)).join(", ") || "none recorded"}.</p>
      <p>Marked absent: {absences.map((v) => date(v.at)).join(", ") || "none recorded"}.</p>
    </section>
  );
}

function ClassReport({ db }: { db: DB }) {
  const target = nipunTarget(db.meta?.grade);
  const rows = db.students.map((student) => {
    const checks = checksOf(db, student.id);
    return { student, checks, last: checks.at(-1) };
  });
  const checked = rows.filter((r) => r.last);
  const help = checked.filter((r) => r.last!.wcpm < target).sort((a, b) => a.last!.wcpm - b.last!.wcpm);
  const stale = rows.filter((r) => !r.last || Date.now() - +new Date(r.last.at) > 7 * DAY);
  const names = (list: typeof rows) => list.map((r) => r.student.name).join(", ") || "none";
  return (
    <>
      <Head db={db} title="Full class report" />
      <h2>Class summary</h2>
      <Table
        head={["Measure", "Value"]}
        rows={[
          ["Children on roll", rows.length],
          ["Children checked", checked.length],
          [`At or above ${target} WCPM`, `${checked.length - help.length} (${checked.length ? Math.round(((checked.length - help.length) / checked.length) * 100) : 0}% of checked)`],
          ["Below target", help.length],
          ["Not checked in 7 days", stale.length],
          ["Average latest speed", `${mean(checked.map((r) => r.last!.wcpm))} WCPM`],
          ["Average latest accuracy", `${mean(checked.map((r) => r.last!.accuracy * 100))}%`],
        ]}
      />
      <h3>Reading levels (ASER)</h3>
      <Table head={[...ASER_LEVELS]} rows={[ASER_LEVELS.map((level) => checked.filter((r) => aserLevel(r.last!.levelAssigned, r.last!.accuracy) === level).length)]} />
      <h3>Groups by need</h3>
      <Table
        head={["Need", "Children", "What to do"]}
        rows={(["decoding", "speed", "phrasing", "comprehension"] as const).map((d) => [DIAGNOSIS_NAME[d], names(rows.filter((r) => r.last?.diagnosis === d)), ADVICE[d]])}
      />
      <h3>Sit with first</h3>
      <p>{names(help.slice(0, 5))}</p>
      <h3>Not checked this week</h3>
      <p>{names(stale)}</p>
      <h2>All children, weakest first</h2>
      <Table
        head={["#", "Name", "Language", "WCPM", "Accuracy", "Level", "Need", "Change", "Checks", "Status"]}
        rows={[...rows].sort((a, b) => (a.last?.wcpm ?? Infinity) - (b.last?.wcpm ?? Infinity) || 0).map((r, i) => [
          i + 1,
          r.student.name,
          langName(r.student.lang),
          r.last ? Math.round(r.last.wcpm) : "-",
          r.last ? pct(r.last.accuracy) : "-",
          r.last ? aserLevel(r.last.levelAssigned, r.last.accuracy) : "-",
          r.last?.diagnosis ? DIAGNOSIS_NAME[r.last.diagnosis] : "-",
          r.checks.length > 1 ? signed(Math.round(r.last!.wcpm - r.checks[0].wcpm)) : "-",
          r.checks.length,
          statusOf(r.last, target),
        ])}
      />
      {db.students.map((student) => (
        <div key={student.id} className="pdf-page">
          <StudentSection db={db} student={student} />
        </div>
      ))}
    </>
  );
}

/** This class plus the classes opened in the School view; demo classes if none are open and demo mode is on. */
function otherClasses(db: DB): { list: ClassSummary[]; demo: boolean } {
  const own = summarizeClass(db);
  let list: ClassSummary[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("padhai-school") ?? "[]");
    if (Array.isArray(saved)) list = saved.flatMap((c) => validateSummary(c) ?? []);
  } catch {
    /* no saved school */
  }
  const demo = !list.length && db.demoMode;
  if (demo) list = CLASSES.map((spec) => summarizeClass(buildClass(spec, db.passages)));
  return { list: [own, ...list.filter((c) => c.className !== own.className)], demo };
}

function Bars({ title, unit, rows }: { title: string; unit: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <>
      <h3>{title}</h3>
      {rows.map(([name, value]) => (
        <div key={name} className="pdf-bar">
          <span>{name}</span>
          <i style={{ width: `${(value / max) * 60}%` }} />
          <b>{value}{unit}</b>
        </div>
      ))}
    </>
  );
}

/** Average speed per month for each class, as lines and as a table. */
function Trend({ classes }: { classes: DB[] }) {
  const rows = classes.map((c) => {
    const by = new Map<string, number[]>();
    for (const s of c.students) for (const a of checksOf(c, s.id)) by.set(a.at.slice(0, 7), [...(by.get(a.at.slice(0, 7)) ?? []), a.wcpm]);
    return { name: c.meta?.className || "3B", by };
  });
  const months = [...new Set(rows.flatMap((r) => [...r.by.keys()]))].sort().slice(-10);
  const max = Math.max(1, ...rows.flatMap((r) => months.map((m) => mean(r.by.get(m) ?? []))));
  const x = (i: number) => 30 + (i * 450) / Math.max(1, months.length - 1);
  const y = (v: number) => 150 - (v / max) * 135;
  const colour = ["#1F2F8F", "#1E7A48", "#b3261e", "#9a6400", "#6a1b9a", "#00838f", "#c2185b", "#455a64"];
  const short = (m: string) => new Date(`${m}-15`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return (
    <>
      <h3>Average reading speed by month (WCPM)</h3>
      <svg viewBox="0 0 520 170" width="100%">
        <line x1="30" x2="480" y1="150" y2="150" stroke="#999" />
        <text x="24" y={y(max) + 4} fontSize="9" textAnchor="end">{max}</text>
        {months.map((m, i) => <text key={m} x={x(i)} y="163" fontSize="8" textAnchor="middle">{short(m)}</text>)}
        {rows.map((r, k) => {
          const pts = months.flatMap((m, i) => (r.by.has(m) ? [[x(i), y(mean(r.by.get(m)!))]] : []));
          return (
            <g key={r.name}>
              <polyline fill="none" stroke={colour[k % 8]} strokeWidth="1.5" points={pts.map((p) => p.join(",")).join(" ")} />
              <text x="488" y={15 + k * 13} fontSize="9" fontWeight="700" fill={colour[k % 8]}>{r.name}</text>
            </g>
          );
        })}
      </svg>
      <Table head={["Class", ...months.map(short)]} rows={rows.map((r) => [r.name, ...months.map((m) => (r.by.has(m) ? mean(r.by.get(m)!) : "-"))])} />
    </>
  );
}

function Compare({ db }: { db: DB }) {
  const { list, demo } = otherClasses(db);
  const share = (c: ClassSummary) => (c.assessed ? Math.round((c.atNipun / c.assessed) * 100) : 0);
  const name = (c: ClassSummary) => `Class ${c.className}`;
  const ranked = [...list].sort((a, b) => share(b) - share(a));
  return (
    <>
      <Head db={db} title="Comparison between classes" />
      {demo ? <p className="pdf-bad">Other classes are synthetic demo data. Open real class files in the School view to compare real classes.</p> : null}
      <h2>Side by side</h2>
      <Table
        head={["Rank", "Class", "Teacher", "Grade", "Children", "Checked", "At NIPUN", "% at NIPUN", "Median WCPM", "Checked in 30 days", "Main need", "Last activity"]}
        rows={ranked.map((c, i) => [i + 1, c.className, c.teacher || "-", c.grade, c.children, c.assessed, c.atNipun, `${share(c)}%`, Math.round(c.medianWcpm), c.recent, c.topDiagnosis ? DIAGNOSIS_NAME[c.topDiagnosis] : "-", c.lastActivity ? date(c.lastActivity) : "-"])}
      />
      <Bars title="Children at or above NIPUN" unit="%" rows={ranked.map((c) => [name(c), share(c)])} />
      <Bars title="Median reading speed" unit=" WCPM" rows={ranked.map((c) => [name(c), Math.round(c.medianWcpm)])} />
      {demo ? <Trend classes={[db, ...CLASSES.filter((c) => c.className !== db.meta?.className).map((spec) => buildClass(spec, db.passages))]} /> : null}
      <h3>Reading levels (ASER), children per level</h3>
      <Table head={["Class", ...ASER_LEVELS]} rows={ranked.map((c) => [c.className, ...c.aser])} />
      <h3>What the comparison says</h3>
      <p>Highest share at NIPUN: {name(ranked[0])} ({share(ranked[0])}%). Lowest: {name(ranked[ranked.length - 1])} ({share(ranked[ranked.length - 1])}%).</p>
      <p>Grades have different targets, so compare classes of the same grade first. A gap is a prompt to ask why, not a ranking of teachers.</p>
    </>
  );
}

/** Renders the report outside the app, opens the print dialog (Save as PDF), then closes. */
export function PdfReport({ db, what, onDone }: { db: DB; what: PdfWhat; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  const student = what.kind === "student" ? db.students.find((s) => s.id === what.id) : undefined;
  const title = student ? `${student.name} reading report` : what.kind === "class" ? "Class reading report" : "Class comparison";
  useEffect(() => {
    const before = document.title;
    document.title = title; // becomes the suggested PDF file name
    const finish = () => done.current();
    window.addEventListener("afterprint", finish);
    const timer = window.setTimeout(() => window.print(), 200);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finish);
      document.title = before;
    };
  }, [title]);
  return createPortal(
    <div id="pdf">
      <style>{CSS}</style>
      {student ? (
        <>
          <Head db={db} title="Student report" />
          <StudentSection db={db} student={student} />
        </>
      ) : what.kind === "class" ? <ClassReport db={db} /> : <Compare db={db} />}
      <Notes />
    </div>,
    document.body,
  );
}

const CSS = `
@media screen { #pdf { display: none; } }
@media print {
  @page { size: A4; margin: 14mm 12mm; }
  body > *:not(#pdf) { display: none !important; }
  body { background: #fff !important; }
  #pdf { color: #111; font-size: 10pt; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #pdf header { border-bottom: 3px solid #1F2F8F; margin-bottom: 10px; padding-bottom: 6px; }
  #pdf .pdf-brand { font-size: 8pt; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: #9a6400; }
  #pdf h1 { font-size: 20pt; font-weight: 800; color: #1F2F8F; }
  #pdf h2 { font-size: 15pt; font-weight: 800; color: #1F2F8F; margin: 12px 0 4px; break-after: avoid; }
  #pdf h3 { font-size: 11pt; font-weight: 700; color: #1F2F8F; margin: 10px 0 4px; break-after: avoid; }
  #pdf p { margin: 3px 0; }
  #pdf table { width: 100%; border-collapse: collapse; margin: 4px 0; font-size: 8.5pt; }
  #pdf th, #pdf td { border: 1px solid #b9c2dd; padding: 3px 4px; text-align: left; vertical-align: top; }
  #pdf th { background: #e8ecf8; font-weight: 700; }
  #pdf thead { display: table-header-group; }
  #pdf tr, #pdf .pdf-chart, #pdf .pdf-bar { break-inside: avoid; }
  #pdf .pdf-chart { max-width: 130mm; }
  #pdf .pdf-page { break-before: page; }
  #pdf .pdf-words { font-size: 12pt; line-height: 1.8; }
  #pdf .pdf-bad { color: #b3261e; font-weight: 700; text-decoration: underline; }
  #pdf .pdf-none { color: #666; font-style: italic; }
  #pdf .pdf-bar { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
  #pdf .pdf-bar span { width: 28mm; }
  #pdf .pdf-bar i { height: 10px; background: #1F2F8F; }
  #pdf footer { margin-top: 14px; border-top: 1px solid #b9c2dd; padding-top: 6px; font-size: 8.5pt; }
}
`;
