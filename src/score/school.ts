import { classDB } from "../seed";
import { SYNTH_SCHOOL_NAMES, schoolSpecs } from "../synth";
import { latestCheck } from "../storage";
import { DIAGNOSIS_NAME, type DB, type Diagnosis } from "../types";
import { ASER_LEVELS, nipunTarget, aserLevel, type AserLevel } from "./aser";
import { SAMPLE_UDISE, UDISE_RE } from "./gov";

/** Aggregates only: no names beyond the "needs attention" list, no audio, no words. */
export interface Attn {
  name: string;
  wcpm: number;
  level: AserLevel;
  diagnosis: Diagnosis | null;
}

export interface ClassSummary {
  school: string;
  className: string;
  teacher: string;
  grade: number;
  children: number;
  /** children with a usable latest check */
  assessed: number;
  atNipun: number;
  /** children checked in the last 30 days */
  recent: number;
  medianWcpm: number;
  topDiagnosis: Diagnosis | null;
  lastActivity: string;
  aser: number[];
  attention: Attn[];
  /** Median WCPM per check round (one point per calendar day with checks), oldest first. Feeds the anomaly jump rules. */
  history?: HistoryPoint[];
  /** Absent in files saved by older versions. */
  dist?: Dist;
}

/** Anonymised per-child distribution: counts only, no names, no ids. */
export interface Dist {
  /** children per WCPM band, see WCPM_BANDS */
  wcpm: number[];
  /** children per diagnosis, in DIAGNOSES order (decoding, speed, phrasing, comprehension) */
  diagnoses: number[];
  /** children with no check in the last 7 days (never checked included) */
  unheard7: number;
}

/** Lower edge of each WCPM band; the last band is open-ended. */
export const WCPM_BANDS = [0, 15, 30, 45, 60, 75, 90];
export const bandLabel = (i: number) => (i === WCPM_BANDS.length - 1 ? `${WCPM_BANDS[i]}+` : `${WCPM_BANDS[i]}-${WCPM_BANDS[i + 1] - 1}`);

export interface HistoryPoint {
  at: number;
  medianWcpm: number;
}

export interface SchoolFile {
  kind: "padhai-school";
  version: 1;
  school: string;
  udise?: string;
  classes: ClassSummary[];
  /** School-level median WCPM per round (median of the classes' medians). */
  history?: HistoryPoint[];
}

export interface Rollup {
  children: number;
  assessed: number;
  atNipun: number;
  pct: number;
  aser: number[];
}

const DAY = 86400000;
const DIAGNOSES = Object.keys(DIAGNOSIS_NAME) as Diagnosis[];

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarizeClass(db: DB, now = Date.now()): ClassSummary {
  const meta = db.meta ?? { school: "Unnamed school", className: "Class", grade: 3, teacher: "" };
  const aser = [0, 0, 0, 0, 0];
  const wcpms: number[] = [];
  const diagnoses: Diagnosis[] = [];
  const attn: Attn[] = [];
  let atNipun = 0;
  const wband = WCPM_BANDS.map(() => 0);
  let unheard7 = 0;
  for (const student of db.students) {
    const check = latestCheck(db, student.id);
    if (!check || +new Date(check.at) < now - 7 * DAY) unheard7++;
    if (!check || check.unclear) continue;
    // Same rule as the Student and teacher cards, so the numbers agree everywhere.
    const level = aserLevel(check.levelAssigned, check.accuracy);
    aser[ASER_LEVELS.indexOf(level)]++;
    wcpms.push(check.wcpm);
    wband[WCPM_BANDS.filter((e) => check.wcpm >= e).length - 1]++;
    if (check.wcpm >= nipunTarget(meta.grade)) atNipun++; // verify against NIPUN Bharat guidelines
    if (check.diagnosis) diagnoses.push(check.diagnosis);
    attn.push({ name: student.name, wcpm: Math.round(check.wcpm), level, diagnosis: check.diagnosis });
  }
  const checks = db.attempts.filter((a) => a.source !== "practice");
  const recent = new Set(checks.filter((a) => +new Date(a.at) >= now - 30 * DAY).map((a) => a.studentId)).size;
  const last = checks.reduce((max, a) => Math.max(max, +new Date(a.at) || 0), 0);
  const top = DIAGNOSES.map((d) => [d, diagnoses.filter((x) => x === d).length] as const).sort((a, b) => b[1] - a[1])[0];
  const days = new Map<string, { at: number; w: number[] }>();
  for (const a of checks) {
    if (a.unclear) continue;
    const at = +new Date(a.at);
    const day = days.get(new Date(at).toDateString()) ?? { at: 0, w: [] };
    day.at = Math.max(day.at, at);
    day.w.push(a.wcpm);
    days.set(new Date(at).toDateString(), day);
  }
  const history = [...days.values()].sort((a, b) => a.at - b.at).slice(-8).map((d) => ({ at: d.at, medianWcpm: Math.round(median(d.w)) }));
  return {
    school: meta.school,
    className: meta.className,
    teacher: meta.teacher,
    grade: meta.grade,
    children: db.students.length,
    assessed: wcpms.length,
    atNipun,
    recent,
    medianWcpm: Math.round(median(wcpms)),
    topDiagnosis: top && top[1] > 0 ? top[0] : null,
    lastActivity: last ? new Date(last).toISOString() : "",
    aser,
    attention: attn.sort((a, b) => a.wcpm - b.wcpm).slice(0, 5),
    history,
    dist: { wcpm: wband, diagnoses: DIAGNOSES.map((d) => diagnoses.filter((x) => x === d).length), unheard7: Math.min(unheard7, db.students.length) },
  };
}

export function rollup(classes: ClassSummary[]): Rollup {
  const aser = ASER_LEVELS.map((_, i) => classes.reduce((sum, c) => sum + c.aser[i], 0));
  const assessed = classes.reduce((sum, c) => sum + c.assessed, 0);
  const atNipun = classes.reduce((sum, c) => sum + c.atNipun, 0);
  return {
    children: classes.reduce((sum, c) => sum + c.children, 0),
    assessed,
    atNipun,
    pct: assessed ? Math.round((atNipun / assessed) * 100) : 0,
    aser,
  };
}

// ---- untrusted input ----

const text = (v: unknown, max = 80): string => (typeof v === "string" ? v.slice(0, max) : "");
const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(100000, Math.max(0, Math.round(v))) : 0);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const parseHistory = (v: unknown): HistoryPoint[] | undefined =>
  Array.isArray(v)
    ? v.slice(0, 40).flatMap((p): HistoryPoint[] => (isObj(p) && typeof p.at === "number" && Number.isFinite(p.at) ? [{ at: p.at, medianWcpm: count(p.medianWcpm) }] : []))
    : undefined;

const parseDist = (v: unknown): Dist | undefined =>
  isObj(v) && Array.isArray(v.wcpm) && v.wcpm.length === WCPM_BANDS.length && Array.isArray(v.diagnoses) && v.diagnoses.length === DIAGNOSES.length
    ? { wcpm: v.wcpm.map(count), diagnoses: v.diagnoses.map(count), unheard7: count(v.unheard7) }
    : undefined;

export function validateSummary(x: unknown): ClassSummary | null {
  if (!isObj(x) || typeof x.className !== "string" || !Array.isArray(x.aser) || x.aser.length !== 5) return null;
  const aser = x.aser.map(count);
  const children = count(x.children);
  const assessed = Math.min(count(x.assessed), children);
  const last = typeof x.lastActivity === "string" && !Number.isNaN(+new Date(x.lastActivity)) ? x.lastActivity.slice(0, 40) : "";
  const attention = (Array.isArray(x.attention) ? x.attention : []).slice(0, 10).flatMap((a): Attn[] => {
    if (!isObj(a) || !ASER_LEVELS.includes(a.level as AserLevel)) return [];
    const diagnosis = DIAGNOSES.includes(a.diagnosis as Diagnosis) ? (a.diagnosis as Diagnosis) : null;
    return [{ name: text(a.name, 40), wcpm: count(a.wcpm), level: a.level as AserLevel, diagnosis }];
  });
  return {
    school: text(x.school),
    className: text(x.className, 20),
    teacher: text(x.teacher),
    grade: count(x.grade),
    children,
    assessed,
    atNipun: Math.min(count(x.atNipun), assessed),
    recent: Math.min(count(x.recent), children),
    medianWcpm: count(x.medianWcpm),
    topDiagnosis: DIAGNOSES.includes(x.topDiagnosis as Diagnosis) ? (x.topDiagnosis as Diagnosis) : null,
    lastActivity: last,
    aser,
    attention,
    history: parseHistory(x.history),
    dist: parseDist(x.dist),
  };
}

export function parseSchoolFile(raw: string): SchoolFile | null {
  try {
    const x: unknown = JSON.parse(raw);
    if (!isObj(x) || x.kind !== "padhai-school" || x.version !== 1 || !Array.isArray(x.classes)) return null;
    const classes = x.classes.slice(0, 200).flatMap((c) => validateSummary(c) ?? []);
    if (!classes.length) return null;
    const udise = typeof x.udise === "string" && UDISE_RE.test(x.udise) ? x.udise : undefined;
    return { kind: "padhai-school", version: 1, school: text(x.school) || "Unnamed school", udise, classes, history: parseHistory(x.history) };
  } catch {
    return null;
  }
}

export function schoolFile(school: string, classes: ClassSummary[], udise?: string): string {
  const file: SchoolFile = { kind: "padhai-school", version: 1, school, udise, classes };
  return JSON.stringify(file, null, 2);
}

const cell = (v: string | number) => {
  const s = String(v).replace(/^[=+\-@\t\r]/, "'$&"); // spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function districtCsv(schools: SchoolFile[]): string {
  const head = ["school", "udise", "classes", "children", "children_checked", "at_nipun", "pct_at_nipun", ...ASER_LEVELS.map((l) => `aser_${l.toLowerCase()}`)];
  const rows = schools.map((s) => {
    const r = rollup(s.classes);
    return [s.school, s.udise ?? "", s.classes.length, r.children, r.assessed, r.atNipun, r.pct, ...r.aser];
  });
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** NIPUN-style CSV: one row per class. Dates are the span of the class's recorded check rounds. */
export function classCsv(schools: SchoolFile[]): string {
  const head = ["udise_code", "school", "class", "grade", "children_assessed", ...ASER_LEVELS.map((l) => `pct_${l.toLowerCase()}`), "median_wcpm", "pct_meeting_nipun_target", "first_check_date", "last_check_date"];
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
  const rows = schools.flatMap((s) =>
    s.classes.map((c) => [
      s.udise ?? "", s.school, c.className, c.grade, c.assessed,
      ...ASER_LEVELS.map((_, i) => pct(c.aser[i], c.assessed)),
      c.medianWcpm, pct(c.atNipun, c.assessed),
      c.history?.length ? iso(c.history[0].at) : c.lastActivity.slice(0, 10), c.lastActivity.slice(0, 10),
    ]),
  );
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

// ---- demo ----

/** Demo schools come from the synthetic hierarchy (src/synth.ts): 6 schools x 3 classes, the app's own class is GHPS Hebbal 3B. */
export const SCHOOLS = SYNTH_SCHOOL_NAMES.map((name, i) => ({ name, idx: i }));

export function demoSchoolFile(now = Date.now(), school = SCHOOLS[0]): SchoolFile {
  const classes = schoolSpecs(school.idx).map((spec) => summarizeClass(classDB(spec, now), now));
  const byDay = new Map<string, number[]>();
  for (const c of classes) for (const h of c.history ?? []) byDay.set(new Date(h.at).toDateString(), [...(byDay.get(new Date(h.at).toDateString()) ?? []), h.medianWcpm]);
  const history = [...byDay].map(([d, w]) => ({ at: +new Date(d), medianWcpm: Math.round(median(w)) })).sort((a, b) => a.at - b.at);
  return { kind: "padhai-school", version: 1, school: school.name, udise: SAMPLE_UDISE[school.idx], classes, history };
}

export function demoDistrict(now = Date.now()): SchoolFile[] {
  return SCHOOLS.map((s) => demoSchoolFile(now, s));
}
