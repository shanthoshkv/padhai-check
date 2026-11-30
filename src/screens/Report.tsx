import { parentStats, praise } from "../copy";
import { needLine, trend, whoNeedsMe } from "../score/classview";
import { go } from "../router";
import { exportClass, importClass, latestCheck } from "../storage";
import { useStore } from "../store";
import { DIAGNOSIS_NAME } from "../types";
import { BigButton, Top, starCount } from "../ui";

function shareText(text: string) {
  if (navigator.share) void navigator.share({ text }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
}

export function ReportScreen() {
  const { db, update } = useStore();
  const needs = whoNeedsMe(db.students, db.attempts, Date.now(), db.visits, db.absences);
  return (
    <main data-testid="report">
      <div className="no-print">
        <Top title="Class sheet" onBack={() => go("#/class")} />
      </div>
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <h2 className="text-[28px] font-bold text-indigo">Class 3B</h2>
        <p className="text-[20px] font-semibold" data-testid="need-line">
          {needLine(needs)}
        </p>
        <p className="text-[16px]">One line each. The arrow compares the latest words-a-minute with the one before it.</p>
        <ul className="grid gap-2">
          {db.students.map((student) => {
            const latest = latestCheck(db, student.id);
            const bars = trend(db.attempts, student.id);
            const last = bars[bars.length - 1];
            const prev = bars[bars.length - 2];
            const arrow = prev === undefined || last === undefined ? "·" : last > prev ? "↑" : last < prev ? "↓" : "→";
            return (
              <li key={student.id} className="grid grid-cols-[1.2fr_1fr_auto_auto] items-baseline gap-2 border-b border-indigo/15 py-2">
                <span className="text-[18px] font-semibold" lang={student.lang}>
                  {student.name}
                </span>
                <span className="text-[16px]">{latest?.diagnosis ? DIAGNOSIS_NAME[latest.diagnosis] : "No check"}</span>
                <span className="text-[18px] font-bold">{last === undefined ? "—" : last}</span>
                <span className="text-[22px] font-bold text-indigo">{arrow}</span>
                {latest && !latest.unclear ? (
                  <button
                    type="button"
                    className="no-print col-span-4 text-left text-[16px] font-semibold text-indigo underline"
                    onClick={() =>
                      shareText(
                        `${parentStats(student, db.attempts).text} ${"★".repeat(starCount(latest.accuracy))} ${praise(student.lang, latest.diagnosis ?? "decoding", latest.practiceWord)}`,
                      )
                    }
                  >
                    Share with parent
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="no-print grid gap-2">
          <BigButton onClick={() => window.print()}>Print or share</BigButton>
          <BigButton
            tone="paper"
            onClick={() => {
              const blob = new Blob([exportClass(db)], { type: "application/json" });
              const file = new File([blob], "padhai-check-3b.json", { type: "application/json" });
              if (navigator.canShare?.({ files: [file] })) {
                void navigator.share({ files: [file] }).then(() => localStorage.setItem("padhai-check-backup", new Date().toISOString()), () => {});
                return;
              }
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "padhai-check-3b.json";
              link.click();
              URL.revokeObjectURL(url);
              localStorage.setItem("padhai-check-backup", new Date().toISOString());
            }}
          >
            Save the class file
          </BigButton>
          <p className="text-center text-[16px]">
            Last saved:{" "}
            {localStorage.getItem("padhai-check-backup")
              ? new Date(localStorage.getItem("padhai-check-backup")!).toLocaleDateString()
              : "never. Save weekly; clearing the browser deletes the class."}
          </p>
          <label className="tap flex cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-indigo bg-paper px-4 text-[20px] font-semibold">
            Open a class file
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void file.text().then((raw) => {
                  const next = importClass(raw);
                  if (!next) return;
                  update(() => next);
                });
              }}
            />
          </label>
        </div>
      </div>
    </main>
  );
}
