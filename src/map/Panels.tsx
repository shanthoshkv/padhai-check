import { useState } from "react";
import { DISTRICTS } from "../score/districtIndex";
import { METRICS, districtStats, lowestDistricts, type Metric } from "../score/gov";
import type { T } from "../i18n";

export const distOf = (id: string) => DISTRICTS.find((d) => d.id === id);

const KEY = "padhai-adopt";
export const loadAdopted = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]; } catch { return []; }
};
export const saveAdopted = (a: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* ignore */ } };

const fmt = (m: Metric, v: number) => v + METRICS.find((x) => x.id === m)!.unit;

export function CompareCard({ t, a, b, metric, month, onClear }: { t: T; a: { id: string; state: string }; b: { id: string; state: string }; metric: Metric; month: number; onClear: () => void }) {
  const sa = districtStats(a.id, a.state, month), sb = districtStats(b.id, b.state, month);
  const na = distOf(a.id)?.name ?? a.id, nb = distOf(b.id)?.name ?? b.id;
  const cur = METRICS.find((x) => x.id === metric)!;
  const diff = cur.get(sb) - cur.get(sa);
  const unit = cur.unit === "%" ? t("pts") : "WCPM";
  const line = diff === 0 ? t("{b} is level with {a}", { a: na, b: nb }) : diff < 0 ? t("{b} is {n} {u} behind {a}", { a: na, b: nb, n: -diff, u: unit }) : t("{b} is {n} {u} ahead of {a}", { a: na, b: nb, n: diff, u: unit });
  return (
    <section data-testid="india-compare" aria-live="polite" className="rounded-lg border border-rule bg-paper p-3">
      <h2 className="text-[18px] font-bold text-indigo">{t("Compare")}</h2>
      <p className="text-[16px] font-bold">{line}</p>
      <table className="mt-1 w-full text-[14px]">
        <thead><tr><th className="text-left" scope="col"><span className="sr-only">{t("Metric")}</span></th><th scope="col" className="text-right">{na}</th><th scope="col" className="text-right">{nb}</th><th scope="col" className="text-right">{t("Diff")}</th></tr></thead>
        <tbody>
          {METRICS.map((m) => {
            const d = m.get(sb) - m.get(sa);
            return (
              <tr key={m.id} className={m.id === metric ? "font-bold" : ""}>
                <th scope="row" className="text-left font-normal">{t(m.label)}</th>
                <td className="text-right">{fmt(m.id, m.get(sa))}</td>
                <td className="text-right">{fmt(m.id, m.get(sb))}</td>
                <td className={`text-right ${d < 0 ? "text-redpen" : d > 0 ? "text-leaf" : ""}`}>{d > 0 ? "+" : ""}{d}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className="mt-2 text-[16px] text-indigo underline" onClick={onClear}>{t("Clear")}</button>
    </section>
  );
}

export function NeedsList({ t, metric, month, state, adopted, onAdopt, onZoom }: { t: T; metric: Metric; month: number; state: string | null; adopted: string[]; onAdopt: (id: string) => void; onZoom: (state: string, id: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const rows = lowestDistricts(metric, month, state);
  return (
    <section data-testid="india-needs" className="rounded-lg border border-rule bg-paper p-3">
      <h2 className="text-[18px] font-bold text-indigo">{t("Needs help most")}</h2>
      <p className="text-[13px]">{state ? t("Lowest 10 in this state") : t("Lowest 10 in India")} — {t(METRICS.find((x) => x.id === metric)!.label)} ({t("illustrative")})</p>
      <ol className="mt-1 grid gap-1">
        {rows.map((r) => (
          <li key={r.id} className="border-b border-rule pb-1 text-[14px]">
            <div className="flex flex-wrap items-center gap-x-2">
              <button type="button" className="text-left text-indigo underline" onClick={() => onZoom(r.state, r.id)}>
                {adopted.includes(r.id) ? <span aria-label={t("Adopted")}>★ </span> : null}{r.name}
              </button>
              <span className="font-bold">{fmt(metric, r.value)}</span>
              {adopted.includes(r.id) ? null : (
                <button type="button" className="ml-auto rounded-[10px] border border-ink px-2 py-0.5 text-[13px] focus-visible:outline-2 focus-visible:outline-indigo" onClick={() => setConfirm(r.id)}>
                  {t("Adopt this district")}
                </button>
              )}
            </div>
            {confirm === r.id ? (
              <div role="alertdialog" aria-label={t("Adopt this district")} className="mt-1 rounded-md border border-ink bg-chalk p-2">
                <p>{t("CSR / volunteer interest noted (demo — nothing is sent)")}</p>
                <div className="mt-1 flex gap-3">
                  <button type="button" autoFocus className="font-bold text-indigo underline" onClick={() => { onAdopt(r.id); setConfirm(null); }}>{t("Confirm")}</button>
                  <button type="button" className="underline" onClick={() => setConfirm(null)}>{t("Cancel")}</button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
