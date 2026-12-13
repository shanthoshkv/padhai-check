import { lazy, Suspense, useEffect, useState } from "react";
import { CommandBar } from "../commandbar";
import { useTri } from "../tri";
const ClassSwitch = lazy(() => import("../classswitch").then((m) => ({ default: m.ClassSwitch })));
import { bulkFirst, bulkHash } from "../score/bulk";
const FiveToday = lazy(() => import("./FiveToday").then((m) => ({ default: m.FiveToday })));
import { commandRoute } from "../score/dispatch";
import { heatmap, trend, visitedToday, whoNeedsMe } from "../score/classview";
import { ASER_LEVELS, nipunTarget, aserLevel, aserLine, type AserLevel } from "../score/aser";
import { parseAddStudent, parseTeacherCommand, parseVisit, romanize, type TeacherCommand } from "../score/commands";
import { earlyWarnings } from "../score/warning";
import { suggestNext, soundParts } from "../score/curriculum";
import { stretchStudents } from "../score/goals";
import { generatePractice } from "../score/generate";
import { groupByNeed, pairReaders, soundOfWeek } from "../score/groups";
import { speak } from "../speech/tts";
import { go, queryOf } from "../router";
import { addAbsence, addStudent, addVisit, latestCheck } from "../storage";
import { needLineT, useT } from "../i18n";
import { useStore } from "../store";
import type { Diagnosis, Lang, Passage, Student } from "../types";
import { DIAGNOSIS_NAME } from "../types";
import { BigButton, DiagnosisIcon, LangSwitch, Mark, Top, WisprField } from "../ui";

function majorityLang(students: Student[]): Lang {
  const n: Record<string, number> = {};
  for (const s of students) n[s.lang] = (n[s.lang] ?? 0) + 1;
  return (Object.keys(n).sort((a, b) => n[b] - n[a])[0] as Lang) ?? "kn";
}

const WEAK: Diagnosis[] = ["decoding", "comprehension"];
const ORDER: Diagnosis[] = ["decoding", "speed", "phrasing", "comprehension"];

export function Dashboard() {
  const { db, update } = useStore();
  const { t, lang } = useT();
  const tr = useTri();
  const [card, setCard] = useState("");
  const needs = whoNeedsMe(db.students, db.attempts, Date.now(), db.visits, db.absences);
  const ready = stretchStudents(db);
  const warnings = earlyWarnings(db.students, db.attempts);
  const cells = heatmap(db.students, db.attempts, db.notes);
  const [sound, setSound] = useState<string | null>(null);
  const [visitText, setVisitText] = useState("");
  const [childText, setChildText] = useState("");
  const [notice, setNotice] = useState("");
  const [weakOnly, setWeakOnly] = useState(false);
  const [filterOn, setFilterOn] = useState(false);
  const [below, setBelow] = useState<AserLevel | null>(null);
  const [nextFor, setNextFor] = useState<{ student: string; passage: Passage } | null>(null);
  const [saved, setSaved] = useState(false);
  const target = nipunTarget(db.meta?.grade);
  const belowLabel = below ? t("below {x} level", { x: below }) : t("below {x} WCPM (NIPUN)", { x: target });
  const belowRows = db.students.flatMap((student) => {
    const attempt = latestCheck(db, student.id);
    if (!attempt) return [];
    const level = aserLevel(attempt.levelAssigned, attempt.accuracy);
    const isBelow = below ? ASER_LEVELS.indexOf(level) < ASER_LEVELS.indexOf(below) : attempt.wcpm < target;
    return isBelow ? [{ student, level, wcpm: Math.round(attempt.wcpm) }] : [];
  });
  const rows = db.students.map((student) => {
    const a = latestCheck(db, student.id);
    return { student, diagnosis: a?.diagnosis ?? null, wcpm: a && !a.unclear ? a.wcpm : null };
  });
  const groups = groupByNeed(rows);
  const pairs = pairReaders(rows);
  const week = soundOfWeek(db.students, db.passages);
  const drill = (ids: string[], mode: Diagnosis) => go(`#/practice/${ids[0]}?mode=${mode}`);
  const chosen = cells.find((cell) => cell.sound === sound);
  const maxCount = Math.max(1, ...cells.map((cell) => cell.count));

  function startBulk() {
    const absent = new Set(db.students.filter((s) => visitedToday(db.absences, s.id)).map((s) => s.id));
    const i = bulkFirst(db.students, absent);
    if (i < 0) return setNotice(t("No one to check today."));
    go(bulkHash(db.students, i));
  }

  function run(cmd: TeacherCommand) {
    setSaved(false);
    setNextFor(null);
    const route = commandRoute(cmd, needs[0]?.student.id ?? null);
    if (route) {
      setNotice(cmd.kind === "open" ? `Opening ${cmd.label}.` : `Opening check for ${cmd.kind === "check" ? cmd.student.name : needs[0].student.name}.`);
      return go(route);
    }
    if (cmd.kind === "who") {
      const answer = needs.length ? `${t("Who needs me today")}: ${needs.slice(0, 3).map((n) => n.student.name).join(", ")}.` : t("No one needs you today.");
      setNotice(answer);
      void speak(answer, lang);
    } else if (cmd.kind === "filter") {
      setBelow(cmd.level);
      setFilterOn(true);
      setNotice("");
      document.getElementById("below-filter")?.scrollIntoView();
    } else if (cmd.kind === "readnext") {
      const passage = suggestNext(cmd.student, db);
      setNextFor(passage ? { student: cmd.student.id, passage } : null);
      setNotice(passage ? "" : `No passage found for ${cmd.student.name}.`);
    } else if (cmd.kind === "practice") {
      const lang = cmd.student?.lang ?? majorityLang(db.students);
      const roman = romanize(cmd.sound);
      const known = db.passages.flatMap((p) => p.sounds ?? []).filter((s) => soundParts(s).some((part) => romanize(part) === roman));
      const passage = [cmd.sound, ...known].map((s) => generatePractice(s, lang, db)).find(Boolean);
      if (!passage) return setNotice(`No words with the ${cmd.sound} sound in the library yet. Dictate a passage that has it.`);
      update((current) => ({ ...current, passages: [...current.passages.filter((p) => p.id !== passage.id), passage] }));
      setNotice(`Practice for ${cmd.sound} saved.`);
      setSaved(true);
    } else if (cmd.kind === "absent") {
      update((current) => addAbsence(current, cmd.student.id));
      setNotice(t("{n} is absent today.", { n: cmd.student.name }));
    } else if (cmd.kind === "weak") {
      setWeakOnly(true);
      setNotice(t("Showing weak readers."));
      document.getElementById("by-diagnosis")?.scrollIntoView();
    } else setNotice(t("No one needs you today."));
  }

  // Commands forwarded from the Assess screen arrive as #/class?cmd=...
  useEffect(() => {
    const text = queryOf(location.hash).get("cmd");
    if (!text) return;
    history.replaceState(null, "", "#/class");
    const cmd = parseTeacherCommand(text, db.students);
    if (cmd) run(cmd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const key = event.key.toLowerCase();
      const next = needs[0];
      if (!next) return;
      if (key === "n") go(`#/student/${next.student.id}`);
      if (key === "a") update((current) => addAbsence(current, next.student.id));
      if (key === "r") go(`#/test?student=${next.student.id}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [needs, update]);

  return (
    <main data-testid="dashboard" className="pb-4">
      <Top title={t("Class {c}", { c: db.meta?.className || "3B" })} onBack={() => go("#/")} />
      <div className="grid gap-3 pl-14 pr-4 pt-3">
        <LangSwitch />
        <Suspense fallback={null}><ClassSwitch /></Suspense>
        <CommandBar
          startOpen
          onCommand={(cmd) => run(cmd)}
          onUndo={() => {
            setBelow(null);
            setFilterOn(false);
            setWeakOnly(false);
            setNextFor(null);
            setNotice("");
          }}
        />
      </div>
      <div className="grid gap-5 pl-14 pr-4 py-4">
        {(() => {
          const cards = [
            ["On target", db.students.filter((s) => (latestCheck(db, s.id)?.wcpm ?? -1) >= target), "text-leaf"],
            ["Need help", db.students.filter((s) => { const a = latestCheck(db, s.id); return a && a.wcpm < target; }), "text-redpen"],
            ["Not checked this week", db.students.filter((s) => { const a = latestCheck(db, s.id); return !a || Date.now() - +new Date(a.at) > 7 * 864e5; }), "text-indigo"],
          ] as const;
          return (
            <div data-testid="class-strip">
              <div className="grid grid-cols-3 gap-2 text-center">
                {cards.map(([label, list, tone]) => (
                  <button key={label} type="button" aria-expanded={card === label} onClick={() => setCard(card === label ? "" : label)} className={`tap flex flex-col items-center rounded-[10px] border-[1.5px] p-2 ${card === label ? "border-indigo bg-indigo/10" : "border-indigo"}`}>
                    <span className={`text-[30px] font-bold ${tone}`}>{list.length}</span>
                    <span className="text-[13px] leading-tight">{tr(label)}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {cards.find(([label]) => label === card)?.[1].map((s) => (
                  <button key={s.id} type="button" className="tap rounded-full border border-indigo px-3 text-[16px] text-indigo" onClick={() => go(`#/student/${s.id}`)}>{s.name}</button>
                ))}
              </div>
            </div>
          );
        })()}
        <Suspense fallback={null}><FiveToday /></Suspense>
        <section>
          <h2 className="text-[26px] font-bold text-indigo">{t("Who needs me today")}</h2>
          <p className="mt-1 text-[17px]" data-testid="who-needs-line">
            {needLineT(t, needs)}
          </p>
          <ul className="mt-2" data-testid="who-needs">
            {needs.map((row) => (
              <li key={row.student.id} className="row pb-2 pt-1">
                <span className="gutter">
                  <Mark kind="open" />
                </span>
                <button
                  type="button"
                  className="tap flex w-full items-center gap-3 text-left"
                  onClick={() => go(`#/student/${row.student.id}`)}
                >
                  <span className="text-indigo">
                    {latestCheck(db, row.student.id)?.diagnosis ? <DiagnosisIcon name={latestCheck(db, row.student.id)!.diagnosis!} /> : null}
                  </span>
                  <span>
                    <span className="block text-[20px] font-semibold" lang={row.student.lang}>
                      {row.student.name}
                    </span>
                    <span className="block text-[16px] text-ink/80">{t(row.reason)}</span>
                  </span>
                </button>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="tap rounded-[10px] border-[1.5px] border-indigo px-2 text-[16px] font-semibold text-indigo"
                    onClick={() => {
                      update((current) => addVisit(current, row.student.id));
                      setNotice(t("Sat with {n}", { n: row.student.name }));
                    }}
                  >
                    {t("Sat together")}
                  </button>
                  <button
                    type="button"
                    data-testid={`absent-${row.student.id}`}
                    className="tap rounded-[10px] border-[1.5px] border-redpen px-2 text-[16px] font-semibold text-redpen"
                    onClick={() => {
                      update((current) => addAbsence(current, row.student.id));
                      setNotice(t("{n} is absent today.", { n: row.student.name }));
                    }}
                  >
                    {t("Absent today")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {notice ? <p className="mt-2 text-[18px] text-leaf">{notice}</p> : null}
          {saved ? (
            <button type="button" className="mt-1 text-[16px] underline" onClick={() => go("#/content")}>
              {t("Open passage library")}
            </button>
          ) : null}
          {nextFor ? (
            <div className="mt-2 grid gap-2" data-testid="read-next">
              <p className="text-[18px]">{t("Read next: {t}", { t: nextFor.passage.title })}</p>
              <BigButton tone="paper" onClick={() => go(`#/test?student=${nextFor.student}&passage=${nextFor.passage.id}`)}>
                {t("Start check")}
              </BigButton>
            </div>
          ) : null}
        </section>

        {ready.length ? (
          <section data-testid="stretch">
            <h2 className="text-[22px] font-bold text-indigo">{t("Ready for the next grade")}</h2>
            <ul>
              {ready.map((student) => (
                <li key={student.id}>
                  <button type="button" className="tap text-left text-[18px] font-semibold" onClick={() => go(`#/test?student=${student.id}`)}>{student.name}</button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {warnings.length ? (
          <section data-testid="early-warning">
            <h2 className="text-[22px] font-bold text-indigo">{t("Needs a closer look")}</h2>
            <ul className="mt-1">
              {warnings.map((w) => (
                <li key={w.student.id} className="row py-1">
                  <button type="button" className="text-left" onClick={() => go(`#/student/${w.student.id}`)}>
                    <span className="block text-[18px] font-semibold" lang={w.student.lang}>{w.student.name}</span>
                    <span className="block text-[15px] text-ink/80">{t(w.reason)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {filterOn ? (
          <section id="below-filter" data-testid="below-filter">
            <p className="text-[18px] font-semibold">{t("Showing: {x}", { x: belowLabel })}</p>
            <button type="button" className="text-left text-[16px] underline" onClick={() => setFilterOn(false)}>
              {t("Clear filter")}
            </button>
            <ul className="mt-1">
              {belowRows.map((row) => (
                <li key={row.student.id} className="row">
                  <button
                    type="button"
                    className="tap flex min-h-[52px] w-full items-center justify-between text-left text-[18px]"
                    onClick={() => go(`#/student/${row.student.id}`)}
                  >
                    <span lang={row.student.lang}>{row.student.name}</span>
                    <span className="font-semibold">{row.level} · {row.wcpm} WCPM</span>
                  </button>
                </li>
              ))}
              {belowRows.length === 0 ? <li className="row text-[16px] text-ink/70">{t("Nobody checked is below this.")}</li> : null}
            </ul>
          </section>
        ) : null}

        <BigButton testId="start-check" onClick={() => go("#/test")}>
          {t("Start a check")}
        </BigButton>
        <BigButton testId="check-class" tone="paper" onClick={() => startBulk()}>
          {t("Check whole class")}
        </BigButton>

        <section className="grid gap-3" id="by-diagnosis">
          <h2 className="text-[22px] font-bold text-indigo">{t("The class")}</h2>
          {weakOnly ? (
            <button type="button" className="text-left text-[16px] underline" onClick={() => setWeakOnly(false)}>
              {t("Weak readers only. Show all.")}
            </button>
          ) : null}
          {ORDER.filter((diagnosis) => !weakOnly || WEAK.includes(diagnosis)).map((diagnosis) => {
            const students = db.students.filter((student) => latestCheck(db, student.id)?.diagnosis === diagnosis);
            return (
              <div key={diagnosis}>
                <h3 className="flex items-center gap-2 text-[18px] font-semibold text-indigo">
                  <DiagnosisIcon name={diagnosis} /> {t(DIAGNOSIS_NAME[diagnosis])}
                </h3>
                <ul className="mt-1">
                  {students.map((student) => {
                    const attempt = latestCheck(db, student.id);
                    return (
                      <li key={student.id} className="row">
                        <span className="gutter text-ink/70" aria-hidden="true">
                          {db.students.indexOf(student) + 1}
                        </span>
                        <button
                          type="button"
                          className="tap flex min-h-[52px] w-full items-center justify-between text-left text-[18px]"
                          onClick={() => go(`#/student/${student.id}`)}
                        >
                          <span lang={student.lang}>{student.name}</span>
                          <span className="font-semibold">
                            {Math.round(attempt?.wcpm ?? 0)} WCPM
                            {attempt ? ` · ${aserLine(attempt.levelAssigned, attempt.accuracy, attempt.wcpm).split(" · ")[0]}` : ""}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {students.length === 0 ? <li className="row flex items-center text-[16px] text-ink/70">{t("Nobody in this group today.")}</li> : null}
                </ul>
              </div>
            );
          })}
        </section>

        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">{t("Note a visit")}</summary>
        <section className="grid gap-2 pb-3">
          <h2 className="sr-only">{t("Note a visit")}</h2>
          <div className="grid gap-2">
            <WisprField value={visitText} onChange={setVisitText} example="Sat with Imran" testId="visit-field" />
            <BigButton
              tone="paper"
              onClick={() => {
                const student = parseVisit(visitText, db.students);
                if (!student) {
                  setNotice(t("Say who you sat with."));
                  return;
                }
                update((current) => addVisit(current, student.id));
                setNotice(t("Sat with {n}", { n: student.name }));
                setVisitText("");
              }}
            >
              {t("Save the visit")}
            </BigButton>
          </div>
        </section>
        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">{t("Add a child")}</summary>
        <section className="grid gap-2 pb-3">
          <h2 className="sr-only">{t("Add a child")}</h2>
          <WisprField value={childText} onChange={setChildText} example="Add Priya, Kannada, class 3B" testId="add-student-field" />
          <BigButton
            tone="paper"
            onClick={() => {
              const added = parseAddStudent(childText);
              if (!added) {
                setNotice(t("Say add, the name, and Kannada, Hindi, or English."));
                return;
              }
              update((current) => addStudent(current, added.name, added.lang));
              setNotice(t("{n} joined class {c}.", { n: added.name, c: db.meta?.className || "3B" }));
              setChildText("");
            }}
          >
            {t("Add to class {c}", { c: db.meta?.className || "3B" })}
          </BigButton>
        </section>

        </details>
        <details className="border-b border-rule" data-testid="groups">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">{t("Practice groups today")}</summary>
          <section className="grid gap-3 pb-3">
            {groups.map((g) => (
              <div key={g.diagnosis} className="rounded-[10px] border-[1.5px] border-indigo/40 px-3 py-2" data-testid="group-card">
                <h3 className="text-[20px] font-bold text-indigo">{t(DIAGNOSIS_NAME[g.diagnosis])}</h3>
                <p className="text-[18px]">{g.students.map((s) => s.name).join(", ")}</p>
                <ol className="list-decimal pl-5 text-[16px]">
                  {g.plan.map((step) => (
                    <li key={step}>{t(step)}</li>
                  ))}
                </ol>
                <BigButton tone="paper" onClick={() => drill(g.students.map((s) => s.id), g.diagnosis)}>
                  {t("Practice passage")}{g.sound ? ` ${g.sound}` : ""}
                </BigButton>
              </div>
            ))}
            {pairs.length ? <h3 className="text-[20px] font-bold text-indigo">{t("Peer reading pairs")}</h3> : null}
            <ul className="text-[18px]" data-testid="pairs">
              {pairs.map((p) => (
                <li key={p.weak.id}>
                  {p.strong.name} {t("reads with")} {p.weak.name}{p.focus ? ` — ${t("focus")}: ${p.focus}` : ""}
                </li>
              ))}
            </ul>
            {week ? (
              <div className="rounded-[10px] border-[1.5px] border-indigo/40 px-3 py-2" data-testid="sound-week">
                <h3 className="text-[20px] font-bold text-indigo">{t("Sound of the week")}: {week.sound}</h3>
                <p className="text-[16px]">{t(week.count === 1 ? "{n} child" : "{n} children", { n: week.count })}</p>
                <p className="text-[18px]">{week.words.join(" · ")}</p>
                <BigButton
                  tone="paper"
                  onClick={() => {
                    const ids = db.students.filter((s) => s.problemSounds.includes(week.sound)).map((s) => s.id);
                    drill(ids, "decoding");
                  }}
                >
                  {t("Start class drill")}
                </BigButton>
              </div>
            ) : null}
          </section>
        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">{t("Problem sounds")}</summary>
        <section className="pb-3">
          <h2 className="sr-only">{t("Problem sounds")}</h2>
          <div className="mt-2 grid grid-cols-3 gap-2" data-testid="heatmap">
            {cells.map((cell) => (
              <button
                key={cell.sound}
                type="button"
                className="tap rounded-[10px] px-2 text-[18px] font-semibold text-chalk"
                style={{ background: `rgba(31, 47, 143, ${0.35 + (cell.count / maxCount) * 0.65})` }}
                onClick={() => setSound(cell.sound === sound ? null : cell.sound)}
              >
                {cell.sound}
              </button>
            ))}
          </div>
          <ul className="mt-2 grid gap-1 text-[18px]" data-testid="sound-counts">
            {cells.map((cell) => (
              <li key={cell.sound}>
                {cell.sound} — {t(cell.count === 1 ? "{n} child" : "{n} children", { n: cell.count })}
              </li>
            ))}
          </ul>
          {chosen ? (
            <div className="mt-3 grid gap-2">
              <p className="text-[18px]">
                {chosen.studentIds
                  .map((id) => db.students.find((student) => student.id === id)?.name)
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <BigButton tone="paper" onClick={() => go(`#/variants?pair=${encodeURIComponent(chosen.sound)}`)}>
                {t("Teach this sound")}
              </BigButton>
              <BigButton tone="paper" onClick={() => go(`#/practice/${chosen.studentIds[0]}?mode=decoding`)}>
                {t("Drill these children")}
              </BigButton>
            </div>
          ) : null}
        </section>

        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">{t("Four weeks of WCPM")}</summary>
        <section className="pb-3">
          <h2 className="sr-only">{t("Four weeks of WCPM")}</h2>
          <p className="text-[16px]">{t("Practice reads are included.")}</p>
          <ul className="mt-3 grid gap-3">
            {db.students.map((student) => {
              const bars = trend(db.attempts, student.id);
              const peak = Math.max(80, ...bars, 1);
              return (
                <li key={student.id} className="flex items-end gap-2">
                  <span className="w-24 shrink-0 text-[16px] font-semibold leading-tight" lang={student.lang}>
                    {student.name}
                  </span>
                  <span className="flex h-16 flex-1 items-end gap-1">
                    {bars.map((value, index) => (
                      <span
                        key={index}
                        className="flex-1 bg-indigo"
                        style={{ height: `${Math.max(8, (value / peak) * 100)}%` }}
                        title={`${value}`}
                      />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        </details>
        <div className="grid gap-2">
          <BigButton tone="paper" onClick={() => go("#/passage")}>
            {t("Dictate a passage")}
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/content")}>
            {t("Passage library")}
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/curriculum")}>
            {t("Syllabus map")}
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/benchmark")}>
            {t("Accuracy check")}
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/variants")}>
            {t("Add a sound pair")}
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/mela")}>
            {t("Reading Mela")}
          </BigButton>
          <BigButton onClick={() => go("#/report")}>
            {t("Class sheet")}
          </BigButton>
        </div>
      </div>
    </main>
  );
}
