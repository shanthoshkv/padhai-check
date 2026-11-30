import { useState } from "react";
import { heatmap, needLine, trend, whoNeedsMe } from "../score/classview";
import { aserLine } from "../score/aser";
import { parseAddStudent, parseTeacherCommand, parseVisit } from "../score/commands";
import { listenOnce } from "../speech/stt";
import { go } from "../router";
import { addAbsence, addStudent, addVisit, latestCheck } from "../storage";
import { useStore } from "../store";
import type { Diagnosis } from "../types";
import { DIAGNOSIS_NAME } from "../types";
import { BigButton, DiagnosisIcon, Mark, Top, WisprField } from "../ui";

const WEAK: Diagnosis[] = ["decoding", "comprehension"];
const ORDER: Diagnosis[] = ["decoding", "speed", "phrasing", "comprehension"];

export function Dashboard() {
  const { db, update } = useStore();
  const needs = whoNeedsMe(db.students, db.attempts, Date.now(), db.visits, db.absences);
  const cells = heatmap(db.students, db.attempts, db.notes);
  const [sound, setSound] = useState<string | null>(null);
  const [visitText, setVisitText] = useState("");
  const [childText, setChildText] = useState("");
  const [notice, setNotice] = useState("");
  const [weakOnly, setWeakOnly] = useState(false);
  const [heard, setHeard] = useState("");
  const [listening, setListening] = useState(false);
  const chosen = cells.find((cell) => cell.sound === sound);
  const maxCount = Math.max(1, ...cells.map((cell) => cell.count));

  async function listen() {
    setListening(true);
    const text = await listenOnce("en", 6000);
    setListening(false);
    setHeard(text);
    const cmd = parseTeacherCommand(text, db.students);
    if (!cmd) return setNotice("Did not understand. Try: next child, mark Ravi absent, show weak readers.");
    if (cmd.kind === "absent") {
      update((current) => addAbsence(current, cmd.student.id));
      setNotice(`${cmd.student.name} is absent today.`);
    } else if (cmd.kind === "weak") {
      setWeakOnly(true);
      setNotice("Showing weak readers.");
      document.getElementById("by-diagnosis")?.scrollIntoView();
    } else if (needs[0]) {
      setNotice(`Opening check for ${needs[0].student.name}.`);
      go(`#/test?student=${needs[0].student.id}`);
    } else setNotice("No one needs you today.");
  }

  return (
    <main data-testid="dashboard" className="pb-4">
      <Top title="Class 3B" onBack={() => go("#/")} />
      <div className="grid gap-5 pl-14 pr-4 py-4">
        <section>
          <h2 className="text-[26px] font-bold text-indigo">Who needs me today</h2>
          <p className="mt-1 text-[17px]" data-testid="who-needs-line">
            {needLine(needs)}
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
                    <DiagnosisIcon name={latestCheck(db, row.student.id)?.diagnosis ?? "decoding"} />
                  </span>
                  <span>
                    <span className="block text-[20px] font-semibold" lang={row.student.lang}>
                      {row.student.name}
                    </span>
                    <span className="block text-[16px] text-ink/80">{row.reason}</span>
                  </span>
                </button>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="tap rounded-[10px] border-[1.5px] border-indigo px-2 text-[16px] font-semibold text-indigo"
                    onClick={() => {
                      update((current) => addVisit(current, row.student.id));
                      setNotice(`Sat with ${row.student.name}`);
                    }}
                  >
                    Sat together
                  </button>
                  <button
                    type="button"
                    data-testid={`absent-${row.student.id}`}
                    className="tap rounded-[10px] border-[1.5px] border-redpen px-2 text-[16px] font-semibold text-redpen"
                    onClick={() => {
                      update((current) => addAbsence(current, row.student.id));
                      setNotice(`${row.student.name} is absent today.`);
                    }}
                  >
                    Absent today
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {notice ? <p className="mt-2 text-[18px] text-leaf">{notice}</p> : null}
        </section>

        <BigButton testId="start-check" onClick={() => go("#/test")}>
          Start a check
        </BigButton>
        <div>
          <BigButton tone="paper" onClick={() => void listen()}>
            {listening ? "Listening..." : "Voice command"}
          </BigButton>
          {heard ? <p className="mt-1 text-[16px]">Heard: {heard}</p> : null}
        </div>

        <section className="grid gap-3" id="by-diagnosis">
          <h2 className="text-[22px] font-bold text-indigo">The class</h2>
          {weakOnly ? (
            <button type="button" className="text-left text-[16px] underline" onClick={() => setWeakOnly(false)}>
              Weak readers only. Show all.
            </button>
          ) : null}
          {ORDER.filter((diagnosis) => !weakOnly || WEAK.includes(diagnosis)).map((diagnosis) => {
            const students = db.students.filter((student) => latestCheck(db, student.id)?.diagnosis === diagnosis);
            return (
              <div key={diagnosis}>
                <h3 className="flex items-center gap-2 text-[18px] font-semibold text-indigo">
                  <DiagnosisIcon name={diagnosis} /> {DIAGNOSIS_NAME[diagnosis]}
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
                  {students.length === 0 ? <li className="row flex items-center text-[16px] text-ink/70">Nobody in this group today.</li> : null}
                </ul>
              </div>
            );
          })}
        </section>

        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">Note a visit</summary>
        <section className="grid gap-2 pb-3">
          <h2 className="sr-only">Visit note</h2>
          <div className="grid gap-2">
            <WisprField value={visitText} onChange={setVisitText} example="Sat with Imran" testId="visit-field" />
            <BigButton
              tone="paper"
              onClick={() => {
                const student = parseVisit(visitText, db.students);
                if (!student) {
                  setNotice("Say who you sat with.");
                  return;
                }
                update((current) => addVisit(current, student.id));
                setNotice(`Sat with ${student.name}`);
                setVisitText("");
              }}
            >
              Save the visit
            </BigButton>
          </div>
        </section>
        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">Add a child</summary>
        <section className="grid gap-2 pb-3">
          <h2 className="sr-only">Add a child</h2>
          <WisprField value={childText} onChange={setChildText} example="Add Priya, Kannada, class 3B" testId="add-student-field" />
          <BigButton
            tone="paper"
            onClick={() => {
              const added = parseAddStudent(childText);
              if (!added) {
                setNotice("Say add, the name, and Kannada, Hindi, or English.");
                return;
              }
              update((current) => addStudent(current, added.name, added.lang));
              setNotice(`${added.name} joined class 3B.`);
              setChildText("");
            }}
          >
            Add to class 3B
          </BigButton>
        </section>

        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">Problem sounds</summary>
        <section className="pb-3">
          <h2 className="sr-only">Problem sounds</h2>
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
                {cell.sound} — {cell.count} {cell.count === 1 ? "child" : "children"}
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
                Teach this sound
              </BigButton>
              <BigButton tone="paper" onClick={() => go(`#/practice/${chosen.studentIds[0]}?mode=decoding`)}>
                Drill these children
              </BigButton>
            </div>
          ) : null}
        </section>

        </details>
        <details className="border-b border-rule">
          <summary className="tap flex cursor-pointer items-center text-[18px] font-semibold text-indigo">Four weeks of WCPM</summary>
        <section className="pb-3">
          <h2 className="sr-only">Four weeks of WCPM</h2>
          <p className="text-[16px]">Practice reads are included.</p>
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
            Dictate a passage
          </BigButton>
          <BigButton tone="paper" onClick={() => go("#/variants")}>
            Add a sound pair
          </BigButton>
          <BigButton onClick={() => go("#/report")}>
            Class sheet
          </BigButton>
        </div>
      </div>
    </main>
  );
}
