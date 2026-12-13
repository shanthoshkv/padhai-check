import { useEffect, useState } from "react";
import { go } from "../router";
import { WisprField } from "../ui";
import type { ManchMentor } from "../types";
import { Back } from "./bits";
import { Replay } from "./Panel";
import { mid, useManch } from "./state";
import { mt } from "./strings";

export function Mentor() {
  const { m, ui, save } = useManch();
  const tr = (key: string) => mt(ui, key);
  const reps = [...m.reps].reverse();
  const [repId, setRepId] = useState(reps[0]?.id ?? "");
  const [clarity, setClarity] = useState(0);
  const [structure, setStructure] = useState(0);
  const [presence, setPresence] = useState(0);
  const [answer, setAnswer] = useState(0);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const rep = m.reps.find((item) => item.id === repId);
  const notes = m.mentors.filter((item) => item.repId === repId);
  return (
    <div className="m-grid" data-testid="manch-mentor">
      <Back hash="#/manch" label={tr("Back")} />
      <h1 className="text-[26px] font-bold">{tr("Score me")}</h1>
      <p className="m-muted">{tr("Manch measures how you speak, not what you think.")}</p>
      {!reps.length ? <p>{tr("No reps yet.")}</p> : (
        <>
          <label className="m-grid">
            {tr("Pick a saved answer.")}
            <select className="m-type" value={repId} onChange={(event) => { setRepId(event.target.value); setSaved(false); }}>
              {reps.map((item) => <option key={item.id} value={item.id}>{item.drill} · {item.at.slice(0, 16)}</option>)}
            </select>
          </label>
          {rep ? (
            <>
              <p className="m-card">{rep.transcript || tr("No clip saved.")}</p>
              <p>{tr("Machine")} · {rep.wpm} {tr("words a minute")} · {rep.fillersPerMin.toFixed(1)} {tr("Fillers")}</p>
              <Replay id={rep.clipId} label={tr("Play")} empty={tr("No clip saved.")} />
            </>
          ) : null}
          <Rubric label={tr("Clarity")} value={clarity} onPick={setClarity} />
          <Rubric label={tr("Structure")} value={structure} onPick={setStructure} />
          <Rubric label={tr("Presence")} value={presence} onPick={setPresence} />
          <Rubric label={tr("Answer to the question")} value={answer} onPick={setAnswer} />
          <div className="rounded-[12px] bg-white p-3 text-ink">
            <WisprField value={note} onChange={setNote} example="One note" testId="manch-mentor-note" />
          </div>
          <button
            type="button"
            className="m-btn"
            onClick={() => {
              if (!repId) return;
              const item: ManchMentor = { id: mid(), repId, clarity, structure, presence, answer, note: note.slice(0, 500), at: new Date().toISOString() };
              save({ ...m, mentors: [...m.mentors, item].slice(-40) });
              setSaved(true);
            }}
          >
            {tr("Save mentor note")}
          </button>
          {saved ? <p>{tr("Saved.")}</p> : null}
          {notes.map((item) => (
            <div key={item.id} className="m-card" data-testid="manch-mentor-card">
              <p className="font-bold">{tr("Mentor")}</p>
              <p>{tr("Clarity")} {item.clarity} · {tr("Structure")} {item.structure} · {tr("Presence")} {item.presence} · {tr("Answer to the question")} {item.answer}</p>
              {item.note ? <p>{item.note}</p> : null}
            </div>
          ))}
        </>
      )}
      <button type="button" className="m-ghost" onClick={() => go("#/manch/log")}>{tr("Practice log")}</button>
    </div>
  );
}

function Rubric({ label, value, onPick }: { label: string; value: number; onPick: (n: number) => void }) {
  return (
    <div className="m-card">
      <p className="font-bold">{label}</p>
      <div className="m-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        {[1, 2, 3, 4].map((n) => (
          <button key={n} type="button" className={n === value ? "m-btn" : "m-ghost"} onClick={() => onPick(n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

export function PracticeLog() {
  const { m, ui } = useManch();
  const tr = (key: string) => mt(ui, key);
  const rows = m.reps.slice(-10);
  const half = Math.floor(rows.length / 2);
  const avg = (list: typeof rows) => (list.length ? list.reduce((sum, rep) => sum + rep.fillersPerMin, 0) / list.length : 0);
  useEffect(() => {
    document.body.classList.add("manch-printing");
    return () => document.body.classList.remove("manch-printing");
  }, []);
  return (
    <div className="m-grid">
      <div className="no-print m-grid">
        <Back hash="#/manch/mentor" label={tr("Back")} />
        <button type="button" className="m-btn" onClick={() => window.print()}>{tr("Print")}</button>
      </div>
      <div className="manch-print m-grid">
        <h1 className="text-[26px] font-bold">Manch · {tr("Practice log")}</h1>
        <p>{tr("Last 10 reps")}</p>
        {!rows.length ? <p>{tr("No reps yet.")}</p> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["", tr("Pace"), tr("Fillers"), tr("Time")].map((head) => <th key={head} style={{ textAlign: "left", borderBottom: "1px solid #999" }}>{head}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((rep) => (
                <tr key={rep.id}>
                  <td>{rep.drill}</td>
                  <td>{rep.wpm}</td>
                  <td>{rep.fillersPerMin.toFixed(1)}</td>
                  <td>{rep.timeOk ? tr("Yes") : tr("No")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p>{tr("Trend")}</p>
        <p>{tr("Fillers per minute, first half to second half.")} {avg(rows.slice(0, half)).toFixed(1)} → {avg(rows.slice(half)).toFixed(1)}</p>
        <p>Manch measures how you speak, not what you think.</p>
      </div>
    </div>
  );
}
