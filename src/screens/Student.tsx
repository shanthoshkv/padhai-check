import { aserLine } from "../score/aser";
import { go } from "../router";
import { latestCheck } from "../storage";
import { useStore } from "../store";
import { DIAGNOSIS_NAME, LEVEL_NAME } from "../types";
import { BigButton, Mark, Top } from "../ui";

export function Student({ id }: { id: string }) {
  const { db } = useStore();
  const student = db.students.find((item) => item.id === id);
  if (!student) return null;
  const attempts = db.attempts
    .filter((attempt) => attempt.studentId === id)
    .sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const latest = latestCheck(db, id);
  const practices = db.practices.filter((item) => item.studentId === id);
  const notes = db.notes.filter((note) => note.studentId === id);
  return (
    <main>
      <Top title={student.name} onBack={() => go("#/class")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <p className="text-[20px] leading-snug">
          {latest?.diagnosis ? DIAGNOSIS_NAME[latest.diagnosis] : "No check yet"}
          {latest ? ` · ${LEVEL_NAME[latest.levelAssigned]} · ${Math.round(latest.wcpm)} WCPM` : ""}
        </p>
        {latest && !latest.unclear ? <p className="text-[18px]">{aserLine(latest.levelAssigned, latest.accuracy, latest.wcpm)}</p> : null}
        {student.problemSounds.length ? <p className="text-[18px]">Sounds: {student.problemSounds.join(", ")}</p> : null}
        <BigButton onClick={() => go("#/test")}>New check</BigButton>
        <BigButton tone="paper" onClick={() => go(`#/practice/${student.id}`)}>
          Practise
        </BigButton>
        {latest ? (
          <BigButton tone="paper" onClick={() => go(`#/result/${latest.id}`)}>
            Latest teacher card
          </BigButton>
        ) : null}
        <section>
          <h2 className="text-[22px] font-bold">Checks</h2>
          <ul className="mt-2">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="row">
                <span className="gutter">
                  <Mark kind={attempt.unclear ? "no" : "ok"} />
                </span>
                <button type="button" className="tap w-full py-1 text-left" onClick={() => go(`#/result/${attempt.id}`)}>
                  <span className="block text-[18px] font-semibold">
                    {attempt.source === "practice" ? "Practice · " : ""}
                    {new Date(attempt.at).toLocaleDateString()} · {attempt.unclear ? "Unclear audio" : `${Math.round(attempt.wcpm)} WCPM`}
                  </span>
                  <span className="block text-[16px]">{attempt.diagnosis ? DIAGNOSIS_NAME[attempt.diagnosis] : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        {practices.length ? (
          <section>
            <h2 className="text-[22px] font-bold">Practice</h2>
            <ul className="mt-2">
              {practices.map((item) => (
                <li key={item.id} className="row flex items-center text-[18px]">
                  {DIAGNOSIS_NAME[item.mode]} · {item.summary}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {notes.length ? (
          <section>
            <h2 className="text-[22px] font-bold">Notes</h2>
            <ul className="mt-2 grid gap-2">
              {notes.map((note) => (
                <li key={note.id} className="text-[18px]">
                  {note.text}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
