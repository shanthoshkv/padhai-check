import { useState } from "react";
import { DISTRICTS } from "../score/districtIndex";
import { METRICS, districtStats, lowestDistricts, stateStats, type DistrictStats, type Metric } from "../score/gov";
import { ASER_LEVELS } from "../score/aser";
import { STATES } from "../score/indiaMap";
import type { T } from "../i18n";

export const distOf = (id: string) => DISTRICTS.find((d) => d.id === id);

const KEY = "padhai-adopt";
export const loadAdopted = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]; } catch { return []; }
};
export const saveAdopted = (a: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* ignore */ } };

const fmt = (m: Metric, v: number) => Number.isFinite(v) ? v + METRICS.find((x) => x.id === m)!.unit : "—";
const SNAME = new Map(STATES.map((s) => [s.code, s.name]));
const ASER_BG = ["bg-redpen", "bg-marigold", "bg-slate/60", "bg-indigo", "bg-leaf"];
const signed = (n: number) => (n > 0 ? "+" : "") + n;

function Side({ t, name, place, stats, metric }: { t: T; name: string; place: string; stats: DistrictStats; metric: Metric; month: number }) {
  const cur = METRICS.find((x) => x.id === metric)!;
  const value = cur.get(stats);
  return (
    <div className="min-w-0">
      <h3 className="text-[16px] font-bold leading-tight">{name}</h3>
      <p className="text-[13px]">{place}</p>
      <p className="mt-1 text-[32px] font-bold leading-none">{Number.isFinite(value) ? `${value}${cur.unit === "%" ? "%" : ""}` : t("Not in ASER 2024")}</p>
      <p className="text-[12px]">{t(cur.label)} ({t("ASER 2024")})</p>
      <dl className="mt-2 grid gap-1 text-[13px]">
        {stats.schools > 0 ? <div><dt>{t("Schools")}</dt><dd className="text-[16px] font-bold">{stats.schools.toLocaleString()}</dd></div> : null}
        {stats.childrenChecked > 0 ? <div><dt>{t("Children checked")}</dt><dd className="text-[16px] font-bold">{stats.childrenChecked.toLocaleString()}</dd></div> : null}
        <div><dt>{t("Std III subtraction %")}</dt><dd className="text-[16px] font-bold">{Number.isFinite(stats.avgWcpm) ? `${stats.avgWcpm}%` : "—"}</dd></div>
      </dl>
      {Number.isFinite(stats.pctAtNipun) ? (
        <>
          <p className="mt-2 text-[13px] font-bold">ASER</p>
          <div className="flex h-4 overflow-hidden rounded-sm" role="img" aria-label={`ASER: ${ASER_LEVELS.map((l, i) => `${l} ${stats.aser[i]}%`).join(", ")}`}>
            {stats.aser.map((v, i) => <div key={ASER_LEVELS[i]} className={ASER_BG[i]} style={{ width: `${v}%` }} />)}
          </div>
          <ul className="mt-1 grid gap-0.5 text-[12px]">
            {ASER_LEVELS.map((l, i) => (
              <li key={l} className="inline-flex items-center gap-1">
                <span className={`inline-block h-2.5 w-2.5 rounded-sm ${ASER_BG[i]}`} />
                {t(l)} {stats.aser[i]}%
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
export type CmpItem = { kind: "state"; code: string } | { kind: "district"; id: string; state: string };
export const cmpKey = (x: CmpItem) => (x.kind === "state" ? `s:${x.code}` : `d:${x.state}:${x.id}`);

function column(item: CmpItem, month: number, t: T) {
  if (item.kind === "state") {
    const name = SNAME.get(item.code) ?? item.code;
    return { key: cmpKey(item), name, place: t("state"), state: item.code, stats: stateStats(item.code, month) };
  }
  const d = distOf(item.id);
  return { key: cmpKey(item), name: d?.name ?? item.id, place: SNAME.get(item.state) ?? item.state, state: item.state, stats: districtStats(item.id, item.state, month) };
}

export function CompareBoard({ t, items, metric, month, onClear }: { t: T; items: CmpItem[]; metric: Metric; month: number; onClear: () => void }) {
  const cols = items.map((item) => column(item, month, t));
  const cur = METRICS.find((x) => x.id === metric)!;
  const pair = cols.length === 2 ? cols : null;
  const diff = pair && Number.isFinite(cur.get(pair[0].stats)) && Number.isFinite(cur.get(pair[1].stats)) ? cur.get(pair[1].stats) - cur.get(pair[0].stats) : NaN;
  const unit = cur.unit === "%" ? t("pts") : "WCPM";
  const line = !pair
    ? t("Comparing {n}", { n: cols.length })
    : !Number.isFinite(diff)
      ? t("Not in ASER 2024")
    : diff === 0
      ? t("{b} is level with {a}", { a: pair[0].name, b: pair[1].name })
      : diff < 0
        ? t("{b} is {n} {u} behind {a}", { a: pair[0].name, b: pair[1].name, n: -diff, u: unit })
        : t("{b} is {n} {u} ahead of {a}", { a: pair[0].name, b: pair[1].name, n: diff, u: unit });
  const rowDefs: { key: string; label: string; mark: boolean; read: (s: DistrictStats) => number; show: (s: DistrictStats) => string }[] = [
    ...METRICS.map((m) => ({ key: m.id, label: t(m.label), mark: true, read: (s: DistrictStats) => m.get(s), show: (s: DistrictStats) => fmt(m.id, m.get(s)) })),
    ...ASER_LEVELS.map((l, i) => ({ key: l, label: `ASER ${t(l)}`, mark: true, read: (s: DistrictStats) => s.aser[i], show: (s: DistrictStats) => `${s.aser[i]}%` })),
  ];
  return (
    <section data-testid="india-compare" aria-live="polite" className="rounded-lg border border-rule bg-paper p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[18px] font-bold text-indigo">{t("Compare")}</h2>
        <button type="button" className="text-[16px] text-indigo underline" onClick={onClear}>{t("Clear comparison")}</button>
      </div>
      <p className="text-[16px] font-bold">{line}</p>
      <div className="mt-2 flex gap-3 overflow-x-auto pb-1">
        {cols.map((c) => (
          <div key={c.key} className="min-w-[150px] flex-1">
            <Side t={t} name={c.name} place={c.place} stats={c.stats} metric={metric} month={month} />
          </div>
        ))}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[280px] text-[13px]">
          <thead>
            <tr>
              <th className="text-left" scope="col"><span className="sr-only">{t("Metric")}</span></th>
              {cols.map((c) => <th key={c.key} scope="col" className="px-1 text-right">{c.name}</th>)}
              {pair ? <th scope="col" className="text-right">{t("Diff")}</th> : null}
            </tr>
          </thead>
          <tbody>
            {rowDefs.map((r) => {
              const vals = cols.map((c) => r.read(c.stats));
              const best = r.mark ? Math.max(...vals) : null;
              const d = pair ? r.read(pair[1].stats) - r.read(pair[0].stats) : 0;
              return (
                <tr key={r.key} className={r.key === metric ? "font-bold" : ""}>
                  <th scope="row" className="py-0.5 pr-2 text-left font-normal">{r.label}</th>
                  {cols.map((c, i) => (
                    <td key={c.key} className={`px-1 text-right ${r.mark && vals[i] === best && vals.some((v) => v !== best) ? "text-leaf" : ""}`}>{r.show(c.stats)}</td>
                  ))}
                  {pair ? <td className={`text-right ${r.mark && d < 0 ? "text-redpen" : r.mark && d > 0 ? "text-leaf" : ""}`}>{signed(d)}</td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function NeedsList({ t, metric, month, state, adopted, onAdopt, onZoom }: { t: T; metric: Metric; month: number; state: string | null; adopted: string[]; onAdopt: (id: string) => void; onZoom: (state: string, id: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const rows = lowestDistricts(metric, month, state);
  return (
    <section data-testid="india-needs" className="rounded-lg border border-rule bg-paper p-3">
      <h2 className="text-[18px] font-bold text-indigo">{t("Needs help most")}</h2>
      <p className="text-[13px]">{state ? t("Lowest 10 in this state") : t("Lowest 10 in India")} — {t(METRICS.find((x) => x.id === metric)!.label)} ({t("ASER 2024")})</p>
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
