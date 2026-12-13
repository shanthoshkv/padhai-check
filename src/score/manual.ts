import type { Attempt, Student } from "../types";
import { parseCommand, romanize } from "./commands";

/** A reading result the teacher typed in. No audio or passage, so passageId is "manual". */
export function manualAttempt(studentId: string, date: string, wcpm: number, accuracyPct: number): Attempt {
  return {
    id: `man-${studentId}-${Date.now()}`,
    studentId,
    passageId: "manual",
    at: new Date(`${date}T12:00:00`).toISOString(),
    words: [],
    unclear: false,
    accuracy: accuracyPct / 100,
    correctWords: 0,
    reached: 0,
    wcpm,
    spanSec: 60,
    hesitations: 0,
    style: "phrase",
    punctuation: { hit: 0, total: 0 },
    pitch: "none",
    comprehension: null,
    diagnosis: null,
    levelAssigned: "story",
    alignment: [],
    practiceWord: "",
    source: "check",
  };
}

/** "Ravi 45 words 90 percent" -> student + numbers. Null unless one child and both numbers. */
export function parseEntry(raw: string, students: Student[]) {
  const text = romanize(raw.replace(/%/g, " percent "));
  const pct = /(\d+) ?(?:percent|pratishat|accuracy)|accuracy (\d+)/.exec(text);
  const rest = pct ? text.replace(pct[0], " ") : text;
  const wcpm = /\d+/.exec(rest);
  const found = parseCommand(raw.replace(/[%\d]+|percent|accuracy|wcpm|words?|minute/gi, " "), students).students;
  if (!pct || !wcpm || found.length !== 1) return null;
  const accuracy = Number(pct[1] ?? pct[2]);
  if (accuracy > 100 || Number(wcpm[0]) > 300) return null;
  return { student: found[0], wcpm: Number(wcpm[0]), accuracy };
}

/** Spreadsheet-safe CSV cell. */
export const csvCell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
