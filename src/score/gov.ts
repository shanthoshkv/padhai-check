import { demoDistrict, rollup, type SchoolFile } from "./school";
import { DISTRICTS } from "./districtIndex";
import { SYNTH_BLOCK } from "../synth";

export const UDISE_RE = /^\d{11}$/;

/** Sample UDISE+ list (demo): fake-but-plausible codes, 29 = Karnataka. Not real schools. */
export const BLOCK = SYNTH_BLOCK;
/** The synthetic district whose numbers come from the school roll-up, not the hash. */
export const DEMO_DISTRICT = { id: "572", state: "KA" };
export const SAMPLE_UDISE: string[] = Array.from({ length: 40 }, (_, i) => `291902${String(10001 + i * 7).padStart(5, "0")}`);

/** Illustrative figures — replace with published NAS/PARAKH data. % of Grade 3 children at grade level. */
export const NAS_COMPARE = { district: 54, state: 51, india: 48 };

/** Illustrative % at NIPUN per state — NOT real data. [code, name, col, row, pct] */
export const STATES: [string, string, number, number, number][] = [
  ["JK", "Jammu & Kashmir", 2, 0, 46], ["LA", "Ladakh", 3, 0, 40],
  ["PB", "Punjab", 2, 1, 62], ["HP", "Himachal Pradesh", 3, 1, 66], ["UK", "Uttarakhand", 4, 1, 52],
  ["HR", "Haryana", 2, 2, 58], ["DL", "Delhi", 3, 2, 55], ["UP", "Uttar Pradesh", 4, 2, 38], ["BR", "Bihar", 5, 2, 30], ["SK", "Sikkim", 6, 2, 57], ["AR", "Arunachal Pradesh", 7, 2, 41],
  ["RJ", "Rajasthan", 2, 3, 44], ["MP", "Madhya Pradesh", 3, 3, 42], ["CG", "Chhattisgarh", 4, 3, 36], ["JH", "Jharkhand", 5, 3, 33], ["WB", "West Bengal", 6, 3, 47], ["AS", "Assam", 7, 3, 45], ["NL", "Nagaland", 8, 3, 49],
  ["GJ", "Gujarat", 2, 4, 53], ["MH", "Maharashtra", 3, 4, 56], ["TS", "Telangana", 4, 4, 50], ["OD", "Odisha", 5, 4, 43], ["ML", "Meghalaya", 7, 4, 35], ["MN", "Manipur", 8, 4, 48],
  ["GA", "Goa", 2, 5, 68], ["KA", "Karnataka", 3, 5, 52], ["AP", "Andhra Pradesh", 4, 5, 51], ["TR", "Tripura", 7, 5, 54], ["MZ", "Mizoram", 8, 5, 64],
  ["KL", "Kerala", 3, 6, 72], ["TN", "Tamil Nadu", 4, 6, 59],
];

export interface VskRow {
  state: string;
  district: string;
  block: string;
  udise: string;
  grade: number;
  assessed: number;
  atNipun: number;
  aserCounts: number[];
  generatedAt: string;
}

/** Mock VSK-style export: one row per class. Format is a guess, not an official schema. */
export function vskExport(schools: SchoolFile[], now = new Date()): VskRow[] {
  return schools.flatMap((s) =>
    s.classes.map((c) => ({
      ...BLOCK,
      udise: s.udise ?? "",
      grade: c.grade,
      assessed: c.assessed,
      atNipun: c.atNipun,
      aserCounts: c.aser,
      generatedAt: now.toISOString(),
    })),
  );
}

/** How many of the sample block's schools appear in the loaded set. */
export const reporting = (schools: SchoolFile[]) => SAMPLE_UDISE.filter((u) => schools.some((s) => s.udise === u)).length;

export interface DistrictStats {
  pctAtNipun: number;
  schools: number;
  childrenChecked: number;
  aser: number[]; // % per ASER_LEVELS, sums to 100
  avgWcpm: number;
  storyPct: number; // % at ASER Story level
  reportingPct: number; // % of schools reporting
}

/** Academic year months, Jun..Mar (index 0..9). */
export const MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
export const LATEST = MONTHS.length - 1;

const seeded = (key: string) => {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296);
};

/** Illustrative: ramps ~18 pts from Jun to `cur` at Mar, tiny noise (+-1, steps are 2), never changes at LATEST. */
function pctAt(cur: number, key: string, month: number): number {
  const r = seeded(`${key}:${month}`)();
  const noise = month === LATEST ? 0 : Math.round(r * 2 - 1);
  return Math.max(3, Math.min(95, Math.round(cur - (18 * (LATEST - month)) / LATEST) + noise));
}

function build(key: string, curPct: number, month: number, rnd: () => number): DistrictStats {
  const pctAtNipun = pctAt(curPct, key, month);
  const schools = 80 + Math.floor(rnd() * 2421);
  const childrenChecked = Math.round(schools * (8 + rnd() * 12));
  // Higher NIPUN share shifts weight toward upper ASER levels.
  const w = [0, 1, 2, 3, 4].map((i) => 0.4 + rnd() + (i / 4) * (pctAtNipun / 50) * 1.5);
  const tot = w.reduce((a, b) => a + b, 0);
  const aser = w.map((x) => Math.floor((x / tot) * 100));
  aser[4] += 100 - aser.reduce((a, b) => a + b, 0);
  const avgWcpm = Math.round(20 + pctAtNipun * 0.6 + rnd() * 8);
  const reportingPct = Math.max(5, Math.min(99, Math.round(30 + pctAtNipun * 0.7 + rnd() * 20)));
  return { pctAtNipun, schools, childrenChecked, aser, avgWcpm, storyPct: aser[4], reportingPct };
}

let rolled: ReturnType<typeof rollupOfDemo> | undefined;
function rollupOfDemo() {
  const schools = demoDistrict();
  const classes = schools.flatMap((s) => s.classes);
  const r = rollup(classes);
  const assessed = classes.reduce((n, c) => n + c.assessed, 0) || 1;
  return {
    schools: schools.length,
    children: r.assessed,
    pct: r.pct,
    avgWcpm: Math.round(classes.reduce((n, c) => n + c.medianWcpm * c.assessed, 0) / assessed),
    aser: (() => {
      const a = r.aser.map((x) => Math.floor((x / (r.assessed || 1)) * 100));
      a[4] += 100 - a.reduce((x, y) => x + y, 0);
      return a;
    })(),
  };
}

/** Illustrative per-district figures, deterministic from the district id and month — NOT real data.
 * Exception: the synthetic home district (Bengaluru Urban) is the sum of the demo schools, ramping up to it over the year. */
export function districtStats(id: string, stateCode: string, month = LATEST): DistrictStats {
  const key = `${stateCode}:${id}`;
  const rnd = seeded(key);
  if (id === DEMO_DISTRICT.id && stateCode === DEMO_DISTRICT.state) {
    const r = (rolled ??= rollupOfDemo());
    const s = build(key, r.pct, month, rnd);
    return {
      ...s,
      schools: r.schools,
      childrenChecked: r.children,
      ...(month === LATEST ? { aser: r.aser, storyPct: r.aser[4], avgWcpm: r.avgWcpm } : { avgWcpm: r.avgWcpm - (LATEST - month) * 2 }),
    };
  }
  const base = STATES.find((s) => s[0] === stateCode)?.[4] ?? 45;
  const cur = Math.max(5, Math.min(95, Math.round(base + (rnd() * 2 - 1) * 12)));
  return build(key, cur, month, rnd);
}

/** Illustrative per-state figures for a month; pctAtNipun at LATEST equals the STATES table. */
export function stateStats(code: string, month = LATEST): DistrictStats {
  const key = `S:${code}`;
  return build(key, STATES.find((s) => s[0] === code)?.[4] ?? 45, month, seeded(key));
}

export type Metric = "nipun" | "wcpm" | "story" | "reporting";
export const METRICS: { id: Metric; label: string; unit: string; bins: number[]; get: (s: DistrictStats) => number }[] = [
  { id: "nipun", label: "% at NIPUN", unit: "%", bins: [40, 50, 60], get: (s) => s.pctAtNipun },
  { id: "wcpm", label: "Avg WCPM", unit: " WCPM", bins: [45, 55, 65], get: (s) => s.avgWcpm },
  { id: "story", label: "% at Story level", unit: "%", bins: [22, 27, 32], get: (s) => s.storyPct },
  { id: "reporting", label: "Schools reporting %", unit: "%", bins: [60, 70, 80], get: (s) => s.reportingPct },
];

/** Index 0..3 of the colour bin for a value. */
export const binOf = (m: Metric, v: number) => METRICS.find((x) => x.id === m)!.bins.filter((b) => v >= b).length;

export interface NeedRow { id: string; name: string; state: string; value: number }
/** The n lowest districts for a metric/month, across India or within one state. */
export function lowestDistricts(metric: Metric, month: number, state?: string | null, n = 10): NeedRow[] {
  const get = METRICS.find((x) => x.id === metric)!.get;
  return DISTRICTS.filter((d) => !state || d.state === state)
    .map((d) => ({ id: d.id, name: d.name, state: d.state, value: get(districtStats(d.id, d.state, month)) }))
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name))
    .slice(0, n);
}
