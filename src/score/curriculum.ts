import { latestCheck } from "../storage";
import type { DB, Passage, Student } from "../types";
import { LEVELS } from "../types";
import { gradeTarget } from "./aser";

const ACCURACY_FLOOR = 0.9;

export interface GradeStep {
  grade: number;
  move: "up" | "down" | "stay";
}

function checksOf(student: Student, db: DB) {
  return db.attempts
    .filter((a) => a.studentId === student.id && a.source !== "practice" && !a.unclear)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at));
}

function passageOf(db: DB, id: string) {
  return db.passages.find((p) => p.id === id);
}

function meets(db: DB, student: Student, attempt: { passageId: string; wcpm: number; accuracy: number; comprehension: number | null }) {
  const passage = passageOf(db, attempt.passageId);
  const grade = passage?.grade ?? db.meta?.grade ?? 1;
  const target = gradeTarget(grade, passage?.lang ?? student.lang);
  return attempt.wcpm >= target.wcpm && attempt.accuracy >= target.accuracy && (attempt.comprehension ?? 0) >= target.comprehension;
}

/** Step up after 2 checks on target, down after 2 under 90% accuracy, else stay. */
export function gradeStep(student: Student, db: DB): GradeStep {
  const checks = checksOf(student, db);
  const last = checks.at(-1);
  const base = (last && passageOf(db, last.passageId)?.grade) || db.meta?.grade || 1;
  const pair = checks.slice(-2);
  if (pair.length === 2 && pair.every((a) => meets(db, student, a))) return { grade: Math.min(10, base + 1), move: "up" };
  if (pair.length === 2 && pair.every((a) => a.accuracy < ACCURACY_FLOOR)) return { grade: Math.max(1, base - 1), move: "down" };
  return { grade: base, move: "stay" };
}

/** "ba/da" -> ["ba", "da"]; a pair counts as hit if either side is in the passage. */
export function soundParts(sound: string): string[] {
  return sound.split("/").map((part) => part.trim()).filter(Boolean);
}

/** Next passage: grade step, then unread and problem-sound overlap. A stay switches genre. */
export function suggestNext(student: Student, db: DB): Passage | undefined {
  const step = gradeStep(student, db);
  const last = latestCheck(db, student.id);
  const lastPassage = last ? passageOf(db, last.passageId) : undefined;
  const read = new Set(db.attempts.filter((a) => a.studentId === student.id).map((a) => a.passageId));
  const parts = student.problemSounds.flatMap(soundParts);
  const pool = db.passages.filter((p) => p.lang === student.lang && !p.practice);
  const score = (p: Passage) =>
    (parts.some((s) => p.sounds?.includes(s) || p.text.includes(s)) ? 2 : 0) + (read.has(p.id) ? 0 : 1);
  const grades = [...new Set(pool.map((p) => p.grade).filter((g): g is number => g != null))].sort(
    (a, b) => Math.abs(a - step.grade) - Math.abs(b - step.grade) || a - b,
  );
  for (const grade of grades.length ? grades : [step.grade]) {
    let group = pool.filter((p) => p.grade === grade);
    if (!group.length) continue;
    if (step.move === "stay" && lastPassage?.genre) {
      const switched = group.filter((p) => p.genre && p.genre !== lastPassage.genre);
      if (switched.length) group = switched;
    }
    const best = [...group].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0];
    if (best) return best;
  }
  const current = LEVELS.indexOf(last?.levelAssigned ?? "words");
  const order = [...LEVELS.keys()].sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b);
  for (const i of order) {
    const best = pool
      .filter((p) => p.level === LEVELS[i])
      .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0];
    if (best) return best;
  }
  return undefined;
}

/** DIKSHA link: the passage's own, else a plain search (no invented content IDs). */
export function dikshaLink(p: Passage): string {
  if (p.diksha) return p.diksha;
  const q = [p.chapter ?? p.title, p.grade ? `class ${p.grade}` : ""].filter(Boolean).join(" ");
  return `https://diksha.gov.in/explore?key=${encodeURIComponent(q)}`;
}

/** App URL that opens a check on this passage; print as a QR in the textbook. */
export const deepLink = (p: Passage, base: string) => `${base}#/test?passage=${encodeURIComponent(p.id)}`;
