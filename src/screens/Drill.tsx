import { nipunTarget } from "../score/aser";
import { WCPM_BANDS, bandLabel, rollup, type ClassSummary, type SchoolFile } from "../score/school";
import { DIAGNOSIS_NAME, type Diagnosis } from "../types";
import { useT } from "../i18n";
import { AserBar } from "./School";

const DIAGS = Object.keys(DIAGNOSIS_NAME) as Diagnosis[];

function Bars({ labels, counts }: { labels: string[]; counts: number[] }) {
  const max = Math.max(1, ...counts);
  return (
    <ul className="grid gap-1">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-2 text-[15px]">
          <span className="w-16 shrink-0">{l}</span>
          <span className="h-4 rounded-[3px] bg-indigo" style={{ width: `${(counts[i] / max) * 60}%`, minWidth: counts[i] ? 4 : 0 }} />
          <span className="font-semibold">{counts[i]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Anonymised child-level distribution for one class: counts only. */
export function ClassDist({ c }: { c: ClassSummary }) {
  const { t } = useT();
  const d = c.dist;
  return (
    <section className="grid gap-3" data-testid="class-dist">
      <p className="text-[18px]">
        <b>{c.assessed}</b> {t("children assessed")} · <b>{c.assessed ? Math.round((c.atNipun / c.assessed) * 100) : 0}%</b> {t("at NIPUN target")} ({nipunTarget(c.grade)} WCPM) · {t("median")} <b>{c.medianWcpm}</b> WCPM
      </p>
      <div>
        <h3 className="text-[17px] font-bold text-indigo">{t("ASER levels")}</h3>
        <AserBar counts={c.aser} />
      </div>
      {d ? (
        <>
          <div>
            <h3 className="text-[17px] font-bold text-indigo">{t("WCPM bands")}</h3>
            <Bars labels={WCPM_BANDS.map((_, i) => bandLabel(i))} counts={d.wcpm} />
          </div>
          <div>
            <h3 className="text-[17px] font-bold text-indigo">{t("Common needs")}</h3>
            <Bars labels={DIAGS.map((x) => DIAGNOSIS_NAME[x])} counts={d.diagnoses} />
          </div>
          <p className="text-[17px]" data-testid="class-unheard">
            <b>{d.unheard7}</b> {t("children not heard in 7+ days")}
          </p>
        </>
      ) : (
        <p className="text-[15px]">{t("This class file is from an older version and has no child-level distribution.")}</p>
      )}
      <p className="text-[13px]">{t("Counts only: no names, no audio.")}</p>
    </section>
  );
}

/** School detail: its classes; tapping one opens the distribution. */
export function SchoolDrill({ s, cls, onClass }: { s: SchoolFile; cls: string; onClass: (name: string) => void }) {
  const { t } = useT();
  const r = rollup(s.classes);
  const picked = s.classes.find((c) => c.className + c.teacher === cls);
  return (
    <section className="grid gap-3" data-testid="school-drill">
      <p className="text-[18px]">
        <b>{r.assessed}</b> {t("children assessed")} · <b>{r.pct}%</b> {t("at NIPUN target")}
      </p>
      <ul className="grid gap-1">
        {s.classes.map((c) => {
          const k = c.className + c.teacher;
          return (
            <li key={k}>
              <button type="button" className={`tap w-full rounded-[8px] border px-3 py-2 text-left text-[18px] ${k === cls ? "border-indigo bg-indigo/10" : "border-indigo/25"}`} onClick={() => onClass(k)} data-testid="drill-class">
                <b>{t("Class")} {c.className}</b> · {c.assessed}/{c.children} · {c.assessed ? Math.round((c.atNipun / c.assessed) * 100) : 0}% NIPUN
              </button>
            </li>
          );
        })}
      </ul>
      {picked ? <ClassDist c={picked} /> : null}
    </section>
  );
}
