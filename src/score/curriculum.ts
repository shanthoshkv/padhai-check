import { latestCheck } from "../storage";
import type { DB, Passage, Student } from "../types";
import { LEVELS } from "../types";

/** "ba/da" -> ["ba", "da"]; a pair counts as hit if either side is in the passage. */
export function soundParts(sound: string): string[] {
  return sound.split("/").map((part) => part.trim()).filter(Boolean);
}

/** Next passage for a child: their current level, problem-sound overlap first, unread first. */
export function suggestNext(student: Student, db: DB): Passage | undefined {
  const current = LEVELS.indexOf(latestCheck(db, student.id)?.levelAssigned ?? "words");
  const read = new Set(db.attempts.filter((a) => a.studentId === student.id).map((a) => a.passageId));
  const parts = student.problemSounds.flatMap(soundParts);
  const pool = db.passages.filter((p) => p.lang === student.lang && !p.practice);
  const score = (p: Passage) =>
    (parts.some((s) => p.sounds?.includes(s) || p.text.includes(s)) ? 2 : 0) + (read.has(p.id) ? 0 : 1);
  // ponytail: nearest level, lower first; no weighting by grade
  const order = [...LEVELS.keys()].sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b);
  for (const i of order) {
    const best = pool
      .filter((p) => p.level === LEVELS[i])
      .sort((a, b) => score(b) - score(a) || (a.grade ?? 9) - (b.grade ?? 9) || a.id.localeCompare(b.id))[0];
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
