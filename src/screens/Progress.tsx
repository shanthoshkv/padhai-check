import { useEffect, useState, type FormEvent } from "react";
import { densify } from "../classes";
import { ClassSwitch } from "../classswitch";
import { ProgressChart } from "../chart";
import { READ_LANGS } from "../langs";
import { go } from "../router";
import { nipunTarget } from "../score/aser";
import { csvCell, manualAttempt, parseEntry } from "../score/manual";
import { parentHash } from "../parentlink";
import { addAttempt, addStudent } from "../storage";
import { useStore } from "../store";
import { useTri } from "../tri";
import { PdfReport, type PdfWhat } from "./PdfReport";
import type { Attempt, DB, Lang, Student } from "../types";
import { Top, WisprField } from "../ui";

// ponytail: English only. Wrap in t() once hi/kn and the 20 locale packs have these lines.

const FIELD = "w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[16px] text-ink";
const BUTTON = "tap rounded-[10px] bg-indigo px-4 text-[16px] font-semibold text-chalk";

const checksOf = (attempts: Attempt[], id: string) =>
  attempts.filter((a) => a.studentId === id && a.source !== "practice" && !a.unclear).sort((a, b) => +new Date(a.at) - +new Date(b.at));

function useToast() {
  const tr = useTri();
  const [on, setOn] = useState(false);
  const toast = on ? <p role="status" className="rounded-[10px] bg-leaf px-3 py-2 text-[16px] font-semibold text-chalk">{tr("Saved ✓")}</p> : null;
  return [toast, () => { setOn(true); window.setTimeout(() => setOn(false), 2000); }] as const;
}

export function classAverage(db: DB) {
  const latest = db.students.map((s) => checksOf(db.attempts, s.id).at(-1)?.wcpm).filter((w): w is number => w !== undefined);
  return latest.length ? latest.reduce((a, b) => a + b, 0) / latest.length : undefined;
}

export function Progress() {
  const { db, update } = useStore();
  const tr = useTri();
  const [band, setBand] = useState<"All" | "On target" | "Need help" | "Not checked">("All");
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Lang>(db.meta?.readLang ?? "kn");
  useEffect(() => {
    if (db.demoMode && db.students.length) update(densify);
  }, [db.demoMode, db.meta?.className]);
  function addChild(event: FormEvent) {
    event.preventDefault();
    update((current) => addStudent(current, name, lang));
    setName("");
  }
  const [query, setQuery] = useState("");
  const [pdf, setPdf] = useState<PdfWhat | null>(null);
  const [weakFirst, setWeakFirst] = useState(false);
  const [said, setSaid] = useState("");
  const [toast, flash] = useToast();
  const entry = parseEntry(said, db.students);
  const speed = (id: string) => checksOf(db.attempts, id).at(-1)?.wcpm ?? Infinity;
  const bandOf = (id: string) => {
    const w = speed(id);
    return w === Infinity ? "Not checked" : w >= nipunTarget(db.meta?.grade) ? "On target" : "Need help";
  };
  const shown = db.students.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()) && (band === "All" || bandOf(s.id) === band));
  if (weakFirst) shown.sort((a, b) => speed(a.id) - speed(b.id) || 0);
  // Class average per calendar month.
  const months = new Map<string, number[]>();
  for (const s of db.students) for (const a of checksOf(db.attempts, s.id)) months.set(a.at.slice(0, 7), [...(months.get(a.at.slice(0, 7)) ?? []), a.wcpm]);
  const average = [...months].sort().slice(-8).map(([m, v]) => ({ at: `${m}-15T12:00:00`, wcpm: v.reduce((x, y) => x + y, 0) / v.length, label: "" }));
  function download() {
    const rows = db.students.flatMap((s) => checksOf(db.attempts, s.id).map((a) => [s.name, a.at.slice(0, 10), Math.round(a.wcpm), Math.round(a.accuracy * 100), a.note ?? ""]));
    const csv = [["Name", "Date", "WCPM", "Accuracy %", "Note"], ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "progress.csv" }).click();
    URL.revokeObjectURL(url);
  }
  return (
    <main data-testid="progress">
      <Top title="Progress" onBack={() => go("#/")} />
      <div className="grid gap-3 pl-14 pr-4 py-4">
        <ClassSwitch />
        <form className="grid gap-2 rounded-[10px] border-[1.5px] border-indigo p-3" onSubmit={addChild}>
          <h2 className="text-[20px] font-bold text-indigo">{tr("Add a student")}</h2>
          <input className={FIELD} aria-label={tr("Student name")} placeholder={tr("Student name")} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <select className={FIELD} aria-label="Reading language" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {READ_LANGS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <button type="submit" className={BUTTON}>{tr("Add student")}</button>
        </form>
        <div className="grid gap-2 rounded-[10px] border-[1.5px] border-indigo p-3">
          <h2 className="text-[20px] font-bold text-indigo">{tr("Add by voice")}</h2>
          <WisprField value={said} onChange={setSaid} example="Ravi 45 words 90 percent" testId="entry-field" />
          {entry ? (
            <button type="button" className={BUTTON} onClick={() => { update((c) => addAttempt(c, manualAttempt(entry.student.id, new Date().toLocaleDateString("en-CA"), entry.wcpm, entry.accuracy))); setSaid(""); flash(); }}>
              Save: {entry.student.name}, {entry.wcpm} WCPM, {entry.accuracy}%
            </button>
          ) : said ? <p className="text-[15px]">{tr("Say name, words a minute, and accuracy percent.")}</p> : null}
        </div>
        {toast}
        <h2 className="text-[20px] font-bold text-indigo">{tr("Class average")}</h2>
        <ProgressChart points={average} target={nipunTarget(db.meta?.grade)} />
        <input className={FIELD} aria-label={tr("Search by name")} placeholder={tr("Search by name")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={BUTTON} aria-pressed={weakFirst} onClick={() => setWeakFirst(!weakFirst)}>{tr("Weakest first")}{weakFirst ? " ✓" : ""}</button>
          <button type="button" className={BUTTON} onClick={download}>{tr("Download CSV")}</button>
          <button type="button" className={BUTTON} onClick={() => setPdf({ kind: "class" })}>{tr("Class PDF")}</button>
          <button type="button" className={BUTTON} onClick={() => setPdf({ kind: "compare" })}>{tr("Compare classes PDF")}</button>
        </div>
        {pdf ? <PdfReport db={db} what={pdf} onDone={() => setPdf(null)} /> : null}
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter">
          {(["All", "On target", "Need help", "Not checked"] as const).map((b) => (
            <button key={b} type="button" aria-pressed={band === b} onClick={() => setBand(b)} className={`tap rounded-full border-[1.5px] px-3 text-[15px] font-semibold ${band === b ? "border-indigo bg-indigo text-chalk" : "border-indigo text-indigo"}`}>{tr(b)}</button>
          ))}
        </div>
        {shown.map((student) => <Row key={student.id} student={student} />)}
      </div>
    </main>
  );
}

function Row({ student }: { student: Student }) {
  const { db, update } = useStore();
  const tr = useTri();
  const [open, setOpen] = useState(false);
  const [pdf, setPdf] = useState(false);
  const today = new Date().toLocaleDateString("en-CA");
  const [date, setDate] = useState(today);
  const [wcpm, setWcpm] = useState("");
  const [accuracy, setAccuracy] = useState("");
  const [note, setNote] = useState("");
  const [toast, flash] = useToast();
  const checks = checksOf(db.attempts, student.id);
  const last = checks.at(-1);
  const prev = checks.at(-2);
  const tone = !last ? "text-ink" : last.wcpm >= nipunTarget(db.meta?.grade) ? "text-leaf" : "text-redpen";
  const arrow = !last || !prev ? "" : last.wcpm > prev.wcpm ? " ↑" : last.wcpm < prev.wcpm ? " ↓" : " →";

  function rename() {
    const name = window.prompt("Student name", student.name)?.trim().slice(0, 40);
    if (name) update((c) => ({ ...c, students: c.students.map((s) => (s.id === student.id ? { ...s, name, aliases: [...new Set([name, ...s.aliases])] } : s)) }));
  }
  function remove() {
    if (window.confirm(`Delete ${student.name} and all their results?`))
      update((c) => ({ ...c, students: c.students.filter((s) => s.id !== student.id), attempts: c.attempts.filter((a) => a.studentId !== student.id), notes: c.notes.filter((n) => n.studentId !== student.id), visits: c.visits.filter((v) => v.studentId !== student.id), absences: c.absences.filter((v) => v.studentId !== student.id), practices: c.practices.filter((p) => p.studentId !== student.id) }));
  }
  function share() {
    const link = `${location.origin}${location.pathname}${parentHash(db, student.id)}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(`${student.name}'s reading progress: ${link}`)}`, "_blank");
  }

  function add(event: FormEvent) {
    event.preventDefault();
    update((current) => addAttempt(current, { ...manualAttempt(student.id, date, Number(wcpm), Number(accuracy)), note: note.trim() || undefined }));
    flash();
    setNote("");
    setWcpm("");
    setAccuracy("");
  }

  return (
    <details className="rounded-[10px] border-[1.5px] border-indigo p-3" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="tap cursor-pointer text-[18px] font-semibold text-indigo">
        <span lang={student.lang}>{student.name}</span>
        <span className={`text-[15px] font-semibold ${tone}`}>
          {last ? ` · ${Math.round(last.wcpm)} WCPM${arrow} · ${checks.length} ${tr("checks")}` : ` · ${tr("no checks yet")}`}
        </span>
      </summary>
      {open ? (
        <div className="mt-2 grid gap-3">
          <ProgressChart points={checks.slice(-8).map((a) => ({ at: a.at, wcpm: a.wcpm, label: "" }))} target={nipunTarget(db.meta?.grade)} average={classAverage(db)} />
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr><th>{tr("Date")}</th><th>WCPM</th><th>{tr("Accuracy")}</th><th></th></tr>
            </thead>
            <tbody>
              {[...checks].reverse().map((a) => (
                <tr key={a.id} className="border-t border-rule">
                  <td>{new Date(a.at).toLocaleDateString()}{a.note ? <span className="block text-[13px] text-ink/70">{a.note}</span> : null}</td>
                  <td>{Math.round(a.wcpm)}</td>
                  <td>{Math.round(a.accuracy * 100)}%</td>
                  <td className="text-right">
                    {a.passageId === "manual" ? (
                      <button type="button" className="tap text-redpen underline" onClick={() => update((current) => ({ ...current, attempts: current.attempts.filter((item) => item.id !== a.id) }))}>{tr("Remove")}</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {toast}
          <form className="grid grid-cols-3 gap-2" onSubmit={add}>
            <input className={`${FIELD} col-span-3`} aria-label="Date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
            <input className={FIELD} aria-label="Words per minute" placeholder="WCPM" type="number" required min={0} max={300} value={wcpm} onChange={(e) => setWcpm(e.target.value)} />
            <input className={FIELD} aria-label="Accuracy percent" placeholder="Accuracy %" type="number" required min={0} max={100} value={accuracy} onChange={(e) => setAccuracy(e.target.value)} />
            <input className={`${FIELD} col-span-3`} aria-label="Note" placeholder={tr("Note (optional)")} maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="submit" className={`${BUTTON} col-span-3`}>{tr("Add")}</button>
          </form>
          <button type="button" className={BUTTON} onClick={() => setPdf(true)}>{tr("Student PDF")}</button>
          {pdf ? <PdfReport db={db} what={{ kind: "student", id: student.id }} onDone={() => setPdf(false)} /> : null}
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className={BUTTON} disabled={!last} onClick={share}>WhatsApp</button>
            <button type="button" className={BUTTON} onClick={rename}>{tr("Rename")}</button>
            <button type="button" className="tap rounded-[10px] border-[1.5px] border-redpen px-4 text-[16px] font-semibold text-redpen" onClick={remove}>{tr("Delete")}</button>
          </div>
        </div>
      ) : null}
    </details>
  );
}
