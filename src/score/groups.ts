import type { Diagnosis, Passage, Student } from "../types";
import { soundParts } from "./curriculum";

export interface Row {
  student: Student;
  diagnosis: Diagnosis | null;
  wcpm: number | null;
}

export interface Group {
  diagnosis: Diagnosis;
  students: Student[];
  sound: string | null;
  plan: string[];
}

export interface Pair {
  strong: Student;
  weak: Student;
  focus: string | null;
}

export const PLAN: Record<Diagnosis, string[]> = {
  decoding: ["2 min: say the problem sounds aloud, children repeat", "5 min: read word cards slowly, point at each letter", "3 min: read a short passage together, one child at a time"],
  speed: ["2 min: warm up on the sight words", "5 min: read the same short passage 3 times, beat your last time", "3 min: partner reads, teacher counts words a minute"],
  phrasing: ["2 min: teacher reads a sentence, children echo with the same stops", "5 min: mark the commas and full stops, read to the marks", "3 min: read aloud like a story, no pointing"],
  comprehension: ["2 min: read the passage together", "5 min: ask who, what, where about each line", "3 min: each child retells it in their own words"],
};

const mostCommon = (xs: string[]): string | null => {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

export function groupByNeed(rows: Row[]): Group[] {
  const out: Group[] = [];
  for (const diagnosis of Object.keys(PLAN) as Diagnosis[]) {
    const students = rows.filter((r) => r.diagnosis === diagnosis).map((r) => r.student);
    if (students.length) out.push({ diagnosis, students, sound: mostCommon(students.flatMap((s) => s.problemSounds)), plan: PLAN[diagnosis] });
  }
  return out;
}

const troubles = (a: Student, b: Student) => {
  const mine = new Set(a.problemSounds.flatMap(soundParts));
  return b.problemSounds.flatMap(soundParts).some((p) => mine.has(p));
};

/** Strongest half with weakest half, weakest first; prefer a strong reader with no overlap in problem sounds. */
export function pairReaders(rows: Row[]): Pair[] {
  const sorted = rows.filter((r) => r.wcpm !== null).sort((a, b) => b.wcpm! - a.wcpm!);
  const half = Math.floor(sorted.length / 2);
  const pool = sorted.slice(0, half).map((r) => r.student);
  const weak = sorted.slice(sorted.length - half).reverse().map((r) => r.student);
  return weak.flatMap((w) => {
    const same = pool.filter((s) => s.lang === w.lang);
    const cands = same.length ? same : pool;
    const strong = cands.find((s) => !troubles(s, w)) ?? cands[0];
    if (!strong) return [];
    pool.splice(pool.indexOf(strong), 1);
    return [{ strong, weak: w, focus: w.problemSounds[0] ?? null }];
  });
}

export interface SoundOfWeek {
  sound: string;
  count: number;
  words: string[];
}

export function soundOfWeek(students: Student[], passages: Passage[]): SoundOfWeek | null {
  const n = new Map<string, number>();
  for (const s of students) for (const p of new Set(s.problemSounds)) n.set(p, (n.get(p) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const parts = soundParts(top[0]).map((p) => p.toLowerCase());
  const words = [...new Set(passages.filter((p) => !p.practice).flatMap((p) => p.text.split(/[\s,.?!।]+/)))]
    .filter((w) => w && parts.some((p) => w.toLowerCase().includes(p)))
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .slice(0, 8);
  return { sound: top[0], count: top[1], words };
}
