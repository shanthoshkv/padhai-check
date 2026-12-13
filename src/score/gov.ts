import { demoDistrict, rollup, type SchoolFile } from "./school";
import { DISTRICTS } from "./districtIndex";
import { SYNTH_BLOCK } from "../synth";

export const UDISE_RE = /^\d{11}$/;

/** Sample UDISE+ list (demo): fake-but-plausible codes, 29 = Karnataka. Not real schools. */
export const BLOCK = SYNTH_BLOCK;
/** The synthetic district whose numbers come from the school roll-up, not the hash. */
export const DEMO_DISTRICT = { id: "572", state: "KA" };
export const SAMPLE_UDISE: string[] = Array.from({ length: 40 }, (_, i) => `291902${String(10001 + i * 7).padStart(5, "0")}`);

/** ASER 2024 rural government schools. Karnataka and India = Std III who can read a Std II text. */
export const NAS_COMPARE = { district: 15.4, state: 15.4, india: 23.4 };

/** [read3, sub3, read5, govt] from ASER 2024 rural government schools.
 * read3: Std III % who can read a Std II text. sub3: Std III % who can subtract.
 * read5: Std V % who can read a Std II text. govt: % of children age 6–14 in a government school.
 * Goa and Manipur were not surveyed. Delhi, Ladakh, and the UTs are not in this rural table.
 * 45.8, 66.0, and 70.1 were split across lines in the PDF text; 70.1 and 66 match the report's own Std V sentence. */
const ASER: Record<string, readonly [number, number, number, number]> = {
  AP: [14.7, 40.9, 37.5, 61.8], AR: [7.2, 30.2, 27.5, 56.3], AS: [13.2, 22.3, 32.8, 69.9],
  BR: [20.1, 28.2, 41.2, 80.1], CG: [24.5, 21.9, 52.3, 80.6], GJ: [24.7, 16.5, 44.6, 86.5],
  HR: [32.1, 33.1, 53.9, 46.0], HP: [49.7, 49.5, 70.1, 58.6], JK: [6.7, 22.7, 21.8, 57.2],
  JH: [14.1, 24.6, 40.3, 77.4], KA: [15.4, 23.9, 32.8, 71.1], KL: [44.4, 26.9, 58.2, 44.5],
  MP: [14.8, 13.0, 37.5, 66.9], MH: [37.0, 31.6, 57.9, 60.9], ML: [15.6, 18.9, 36.6, 38.4],
  MZ: [25.0, 55.3, 65.9, 59.3], NL: [7.1, 31.4, 27.1, 45.6], OD: [37.7, 34.6, 57.2, 88.6],
  PB: [32.6, 45.8, 66.0, 58.0], RJ: [12.1, 10.4, 37.7, 59.3], SK: [24.7, 35.1, 52.4, 69.0],
  TN: [13.2, 27.6, 37.0, 68.7], TS: [6.8, 29.1, 29.3, 59.8], TR: [19.5, 28.0, 34.7, 73.8],
  UP: [27.9, 31.6, 50.5, 49.1], UK: [35.6, 26.7, 60.3, 62.8], WB: [34.0, 37.5, 53.9, 89.6],
};

/** [code, name, col, row, Std III reading %]. Unsurveyed states keep 0. */
export const STATES: [string, string, number, number, number][] = [
  ["JK", "Jammu & Kashmir", 2, 0, 6.7], ["LA", "Ladakh", 3, 0, 0],
  ["PB", "Punjab", 2, 1, 32.6], ["HP", "Himachal Pradesh", 3, 1, 49.7], ["UK", "Uttarakhand", 4, 1, 35.6],
  ["HR", "Haryana", 2, 2, 32.1], ["DL", "Delhi", 3, 2, 0], ["UP", "Uttar Pradesh", 4, 2, 27.9], ["BR", "Bihar", 5, 2, 20.1], ["SK", "Sikkim", 6, 2, 24.7], ["AR", "Arunachal Pradesh", 7, 2, 7.2],
  ["RJ", "Rajasthan", 2, 3, 12.1], ["MP", "Madhya Pradesh", 3, 3, 14.8], ["CG", "Chhattisgarh", 4, 3, 24.5], ["JH", "Jharkhand", 5, 3, 14.1], ["WB", "West Bengal", 6, 3, 34.0], ["AS", "Assam", 7, 3, 13.2], ["NL", "Nagaland", 8, 3, 7.1],
  ["GJ", "Gujarat", 2, 4, 24.7], ["MH", "Maharashtra", 3, 4, 37.0], ["TS", "Telangana", 4, 4, 6.8], ["OD", "Odisha", 5, 4, 37.7], ["ML", "Meghalaya", 7, 4, 15.6], ["MN", "Manipur", 8, 4, 0],
  ["GA", "Goa", 2, 5, 0], ["KA", "Karnataka", 3, 5, 15.4], ["AP", "Andhra Pradesh", 4, 5, 14.7], ["TR", "Tripura", 7, 5, 19.5], ["MZ", "Mizoram", 8, 5, 25.0],
  ["KL", "Kerala", 3, 6, 44.4], ["TN", "Tamil Nadu", 4, 6, 13.2],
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
  avgWcpm: number; // ASER 2024 Std III % who can subtract
  storyPct: number; // ASER 2024 Std V % who can read a Std II text
  reportingPct: number; // ASER 2024 % of children age 6–14 in a government school
}

/** Academic year months, Jun..Mar (index 0..9). */
export const MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
export const LATEST = MONTHS.length - 1;

const NONE: DistrictStats = { pctAtNipun: NaN, schools: 0, childrenChecked: 0, aser: [0, 0, 0, 0, 0], avgWcpm: NaN, storyPct: NaN, reportingPct: NaN };

/** All-India Std III mix (all schools, ASER 2024 Table 4): letter, word, Std I. The state table publishes only the top band for government schools, so the lower three use this mix. */
function bands(top: number): number[] {
  const w = [8.2, 22.6, 22.2, 19.9];
  const rem = 100 - top;
  const raw = w.map((x) => (rem * x) / 72.9);
  const out = raw.map((x) => Math.floor(x));
  let left = Math.round(rem) - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - out[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (let i = 0; i < left; i++) out[order[i][1]]++;
  const row = [...out, Math.round(top)];
  row[3] += 100 - row.reduce((a, b) => a + b, 0);
  return row;
}

function fromSurvey(code: string): DistrictStats {
  const row = ASER[code];
  if (!row) return NONE;
  const [read3, sub3, read5, govt] = row;
  return { pctAtNipun: read3, schools: 0, childrenChecked: 0, aser: bands(read3), avgWcpm: sub3, storyPct: read5, reportingPct: govt };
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

/** State ASER 2024 figure for every district. Bengaluru Urban's NIPUN % and school counts are the loaded demo classes. */
export function districtStats(id: string, stateCode: string, _month = LATEST): DistrictStats {
  const s = fromSurvey(stateCode);
  if (id === DEMO_DISTRICT.id && stateCode === DEMO_DISTRICT.state && Number.isFinite(s.pctAtNipun)) {
    const r = (rolled ??= rollupOfDemo());
    return { ...s, pctAtNipun: r.pct, schools: r.schools, childrenChecked: r.children, aser: r.aser };
  }
  return s;
}

/** ASER 2024 is one survey, so the month does not change the figure. */
export function stateStats(code: string, _month = LATEST): DistrictStats {
  return fromSurvey(code);
}

export type Metric = "nipun" | "wcpm" | "story" | "reporting";
export const METRICS: { id: Metric; label: string; unit: string; bins: number[]; get: (s: DistrictStats) => number }[] = [
  { id: "nipun", label: "% at NIPUN", unit: "%", bins: [15, 25, 35], get: (s) => s.pctAtNipun },
  { id: "wcpm", label: "Std III subtraction %", unit: "%", bins: [20, 30, 40], get: (s) => s.avgWcpm },
  { id: "story", label: "Std V reading %", unit: "%", bins: [40, 50, 60], get: (s) => s.storyPct },
  { id: "reporting", label: "In a government school %", unit: "%", bins: [50, 65, 75], get: (s) => s.reportingPct },
];

/** Index 0..3 of the colour bin for a value. */
export const binOf = (m: Metric, v: number) => METRICS.find((x) => x.id === m)!.bins.filter((b) => v >= b).length;

export interface NeedRow { id: string; name: string; state: string; value: number }
/** The n lowest districts for a metric/month, across India or within one state. */
export function lowestDistricts(metric: Metric, month: number, state?: string | null, n = 10): NeedRow[] {
  const get = METRICS.find((x) => x.id === metric)!.get;
  return DISTRICTS.filter((d) => !state || d.state === state)
    .map((d) => ({ id: d.id, name: d.name, state: d.state, value: get(districtStats(d.id, d.state, month)) }))
    .filter((d) => Number.isFinite(d.value))
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name))
    .slice(0, n);
}
