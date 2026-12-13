import { DRILLS } from "./content";
import { Replay } from "./Panel";
import { ladderIndex, LADDER, personalBests } from "./score";
import { useManch } from "./state";
import { mt } from "./strings";
import { Back } from "./bits";
import { shareCard } from "../share";

export function Progress() {
  const { m, ui } = useManch();
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const index = ladderIndex(m.reps);
  const best = personalBests(m.reps);
  const room = LADDER[index];
  const roomName = ui === "hi" ? room.hi : ui === "kn" ? room.kn : room.en;
  return (
    <div className="m-grid" data-testid="manch-progress">
      <Back hash="#/manch" label={tr("Back")} />
      <h1 className="text-[28px] font-bold">{tr("Progress")}</h1>
      <p>{tr("You against your last attempt.")}</p>
      <p>{tr("{n} day streak", { n: m.streak?.n ?? 0 })}</p>
      <p className="m-muted">{tr("One rep a day. A missed day starts again at one.")}</p>
      <p className="m-muted">{tr("A room opens after 5 solid reps in the room below.")}</p>
      <div className="m-grid">
        {LADDER.map((step, stepIndex) => {
          const open = stepIndex <= index;
          const fresh = stepIndex === index && index > 0 && m.reps.filter((rep) => rep.room === LADDER[stepIndex - 1].id && rep.good).length === 5;
          const name = ui === "hi" ? step.hi : ui === "kn" ? step.kn : step.en;
          return (
            <div key={step.id} className={`m-card ${open && fresh ? "m-pop" : ""}`} data-testid={`manch-room-${step.id}`}>
              <p className="text-[18px] font-bold">{name}</p>
              <p className="m-muted">{open ? tr("Unlocked") : tr("A room opens after 5 solid reps in the room below.")}</p>
            </div>
          );
        })}
      </div>
      <div className="m-card m-grid">
        <h2 className="text-[20px] font-bold">{tr("Personal bests")}</h2>
        <p className="m-row"><span>{tr("Lowest fillers per minute")}</span><span>{best.lowestFillers == null ? "—" : best.lowestFillers.toFixed(1)}</span></p>
        <p className="m-row"><span>{tr("Longest clean run")}</span><span>{Math.round(best.longestCleanSec)}s</span></p>
        <p className="m-row"><span>{tr("Time discipline")}</span><span>{best.timeHits}</span></p>
      </div>
      {DRILLS.map((drill) => {
        const mine = m.reps.filter((rep) => rep.drill === drill.id && rep.clipId);
        if (mine.length < 2) return null;
        const early = mine[0];
        const late = mine[mine.length - 1];
        const name = ui === "hi" ? drill.hi : ui === "kn" ? drill.kn : drill.en;
        return (
          <div key={drill.id} className="m-card m-grid">
            <p className="font-bold">{name}</p>
            <p>{tr("{a} fillers a minute then, {b} now.", { a: early.fillersPerMin.toFixed(1), b: late.fillersPerMin.toFixed(1) })}</p>
            <div className="m-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <Replay id={early.clipId} label={tr("Then")} empty={tr("No clip saved.")} />
              <Replay id={late.clipId} label={tr("Now")} empty={tr("No clip saved.")} />
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="m-btn"
        onClick={() => {
          void shareCard({
            title: "Manch",
            subtitle: roomName,
            big: best.lowestFillers == null ? "—" : best.lowestFillers.toFixed(1),
            bigLabel: "Lowest fillers / min",
            rows: [
              ["Room", roomName],
              ["Streak", String(m.streak?.n ?? 0)],
              ["Clean run", `${Math.round(best.longestCleanSec)}s`],
            ],
            footer: "Own the room.",
            fileName: "manch-room.png",
          });
        }}
      >
        {tr("Share")}
      </button>
    </div>
  );
}
