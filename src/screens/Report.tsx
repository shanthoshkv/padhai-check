import { parentStats, praise } from "../copy";
import { trend, whoNeedsMe } from "../score/classview";
import { NIPUN_WCPM } from "../score/aser";
import { groupByNeed, pairReaders, soundOfWeek } from "../score/groups";
import { earlyWarnings } from "../score/warning";
import { shareCard } from "../share";
import { hm, timeSaved } from "../score/timesaved";
import { go } from "../router";
import { exportClass, importClass, latestCheck } from "../storage";
import { needLineT, useT } from "../i18n";
import { useStore } from "../store";
import { DIAGNOSIS_NAME, type ClassMeta } from "../types";
import { BigButton, LangSwitch, Top, starCount } from "../ui";

function shareText(text: string) {
  if (navigator.share) void navigator.share({ text }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
}

const TERMS = ["Start of year (Jun-Sep)", "Middle (Oct-Jan)", "End (Feb-Apr)"];
// Indian academic year; May is vacation so it is ignored.
const termOf = (iso: string) => {
  const m = new Date(iso).getMonth();
  return m >= 5 && m <= 8 ? 0 : m >= 9 || m === 0 ? 1 : m >= 1 && m <= 3 ? 2 : -1;
};
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export function ReportScreen() {
  const { db, update } = useStore();
  const { t } = useT();
  const needs = whoNeedsMe(db.students, db.attempts, Date.now(), db.visits, db.absences);
  const meta = db.meta ?? { school: "", className: "3B", grade: 3, teacher: "" };
  const setMeta = (patch: Partial<ClassMeta>) => update((d) => ({ ...d, meta: { ...meta, ...d.meta, ...patch } }));
  const fileName = `padhai-check-${(meta.className || "class").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
  const real = db.attempts.filter((a) => !a.unclear && a.source !== "practice");
  const termAvg = (id?: string) => TERMS.map((_, i) => avg(real.filter((a) => termOf(a.at) === i && (!id || a.studentId === id)).map((a) => a.wcpm)));
  const classAvg = termAvg();
  const atTarget = db.students.filter((s) => (latestCheck(db, s.id)?.wcpm ?? 0) >= NIPUN_WCPM).length;
  const ts = timeSaved(db.attempts);
  const rows = db.students.map((student) => {
    const a = latestCheck(db, student.id);
    return { student, diagnosis: a?.diagnosis ?? null, wcpm: a && !a.unclear ? a.wcpm : null };
  });
  const groups = groupByNeed(rows);
  const pairs = pairReaders(rows);
  const week = soundOfWeek(db.students, db.passages);
  const warns = earlyWarnings(db.students, db.attempts);
  const field = "mt-1 w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink";
  return (
    <main data-testid="report">
      <div className="no-print">
        <Top title={t("Class sheet")} onBack={() => go("#/class")} />
      </div>
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <div className="no-print">
          <LangSwitch />
        </div>
        <h2 className="text-[28px] font-bold text-indigo">{meta.className ? t("Class {c}", { c: meta.className }) : t("Class sheet")}</h2>
        <p className="text-[20px] font-semibold" data-testid="need-line">
          {needLineT(t, needs)}
        </p>
        <details className="no-print rounded-[10px] border-[1.5px] border-indigo/40 px-3 py-2" data-testid="class-details">
          <summary className="cursor-pointer text-[18px] font-semibold text-indigo">
            {t("Class details")}{meta.school ? `: ${meta.school}` : ""}
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className="col-span-2 text-[16px] font-semibold">
              {t("School")}
              <input className={field} value={meta.school} onChange={(e) => setMeta({ school: e.target.value })} />
            </label>
            <label className="text-[16px] font-semibold">
              {t("Class")}
              <input className={field} value={meta.className} placeholder="3B" onChange={(e) => setMeta({ className: e.target.value })} />
            </label>
            <label className="text-[16px] font-semibold">
              {t("Grade")}
              <input className={field} type="number" min={1} max={10} value={meta.grade} onChange={(e) => setMeta({ grade: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
            </label>
            <label className="col-span-2 text-[16px] font-semibold">
              {t("Teacher")}
              <input className={field} value={meta.teacher} onChange={(e) => setMeta({ teacher: e.target.value })} />
            </label>
          </div>
        </details>
        <p className="text-[16px]">{t("One line each. The arrow compares the latest words-a-minute with the one before it.")}</p>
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
                <span className="text-[16px]">{latest?.diagnosis ? t(DIAGNOSIS_NAME[latest.diagnosis]) : t("No check")}</span>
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
                    {t("Share with parent")}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <section data-testid="term-report">
          <h3 className="text-[22px] font-bold text-indigo">{t("Term report: words a minute")}</h3>
          <table className="mt-1 w-full text-left text-[16px]">
            <thead>
              <tr>
                <th>{t("Child")}</th>
                {TERMS.map((x) => (
                  <th key={x}>{t(x)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {db.students.map((st) => (
                <tr key={st.id} className="border-b border-indigo/15">
                  <td lang={st.lang}>{st.name}</td>
                  {termAvg(st.id).map((v, i) => (
                    <td key={i}>{v ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section data-testid="smc-summary" className="rounded-[10px] border-[1.5px] border-indigo px-3 py-2">
          <h3 className="text-[22px] font-bold text-indigo">{t("School Management Committee summary")}</h3>
          <p className="text-[16px]">
            {meta.school} {t("Class {c}", { c: meta.className })} {meta.teacher ? `· ${meta.teacher}` : ""}
          </p>
          <p className="mt-1 text-[16px] font-semibold">
            {TERMS.map((x, i) => `${t(x)}: ${classAvg[i] ?? "—"}`).join("  |  ")}
          </p>
          <ul className="mt-1 list-disc pl-5 text-[16px]">
            <li>{t("{n} of {m} children read at the target of {w} words a minute.", { n: atTarget, m: db.students.length, w: NIPUN_WCPM })}</li>
            <li>{classAvg[2] !== null && classAvg[0] !== null ? (classAvg[2] >= classAvg[0] ? t("Class reading speed has gone up since the start of the year.") : t("Class reading speed is lower than at the start of the year.")) : t("More checks are needed to compare terms.")}</li>
            <li>{needLineT(t, needs)}</li>
          </ul>
        </section>
        <section data-testid="handover" className="grid gap-1 text-[16px]">
          <h3 className="text-[22px] font-bold text-indigo">{t("Substitute teacher handover")}</h3>
          <p>{t("Class {c}", { c: meta.className })} · {db.students.length} {t("children")} · {atTarget} {t("at target")}. {needLineT(t, needs)}</p>
          <h4 className="font-bold">{t("Practice groups today")}</h4>
          {groups.map((g) => (
            <p key={g.diagnosis}>
              <b>{t(DIAGNOSIS_NAME[g.diagnosis])}:</b> {g.students.map((s) => s.name).join(", ")}. {g.plan.map((x) => t(x)).join(" → ")}
            </p>
          ))}
          <h4 className="font-bold">{t("Peer reading pairs")}</h4>
          {pairs.map((p) => (
            <p key={p.weak.id}>
              {p.strong.name} {t("reads with")} {p.weak.name}{p.focus ? ` — ${t("focus")}: ${p.focus}` : ""}
            </p>
          ))}
          {week ? (
            <p>
              <b>{t("Sound of the week")}: {week.sound}</b> ({week.count}) {week.words.join(" · ")}
            </p>
          ) : null}
          <h4 className="font-bold">{t("Needs a closer look")}</h4>
          {warns.length ? warns.map((w) => <p key={w.student.id}>{w.student.name}: {t(w.reason)}</p>) : <p>—</p>}
        </section>
        <section data-testid="time-saved">
          <p className="text-[16px] font-semibold">
            {t("Paper reading tests: {p} this term · Padhai Check: {a} · Saved {s}", { p: hm(ts.paperMin), a: hm(ts.appMin), s: hm(ts.savedMin) })} ({t("estimate")})
          </p>
          <p className="text-[14px]">{t("Assumes 4 min per child per paper test + 15 min per class round to compile; 1.5 min per child with the app.")}</p>
        </section>
        <div className="no-print grid gap-2">
          <BigButton
            tone="paper"
            onClick={() =>
              void shareCard({
                title: t("Class {c}", { c: meta.className }),
                subtitle: meta.school || t("Class sheet"),
                big: `${atTarget}/${db.students.length}`,
                bigLabel: t("children at the target of {w} words a minute", { w: NIPUN_WCPM }),
                rows: TERMS.map((x, i) => [t(x), `${classAvg[i] ?? "—"} WCPM`] as [string, string]),
                footer: "Padhai Check",
                fileName: `class-${(meta.className || "class").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`,
              })
            }
          >
            {t("Share class card")}
          </BigButton>
          <BigButton onClick={() => window.print()}>{t("Print or share")}</BigButton>
          <BigButton tone="paper" onClick={() => window.print()}>{t("Print handover")}</BigButton>
          <BigButton
            tone="paper"
            onClick={() => {
              const blob = new Blob([exportClass(db)], { type: "application/json" });
              const file = new File([blob], fileName, { type: "application/json" });
              if (navigator.canShare?.({ files: [file] })) {
                void navigator.share({ files: [file] }).then(() => localStorage.setItem("padhai-check-backup", new Date().toISOString()), () => {});
                return;
              }
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = fileName;
              link.click();
              URL.revokeObjectURL(url);
              localStorage.setItem("padhai-check-backup", new Date().toISOString());
            }}
          >
            {t("Save the class file")}
          </BigButton>
          <p className="text-center text-[16px]">
            {t("Last saved:")}{" "}
            {localStorage.getItem("padhai-check-backup")
              ? new Date(localStorage.getItem("padhai-check-backup")!).toLocaleDateString()
              : t("never. Save weekly; clearing the browser deletes the class.")}
          </p>
          <label className="tap flex cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-indigo bg-paper px-4 text-[20px] font-semibold">
            {t("Open a class file")}
            <input
              type="file"
              accept=".json,application/json"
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
