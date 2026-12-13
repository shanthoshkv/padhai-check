import { describe, expect, it } from "vitest";
import type { Attempt, DB, Student } from "../types";
import { classMedianGrowth, stretchStudents, termGrowth, weeklyPlan } from "./goals";

const student: Student = { id: "s", name: "A", aliases: [], lang: "en", problemSounds: [] };
const base = { version: 1, demoMode: true, students: [student], passages: [], attempts: [], notes: [], variants: [], visits: [], absences: [], practices: [], meta: { school: "", className: "3B", grade: 5, teacher: "" } } as DB;

function attempt(wcpm: number, extra: Partial<Attempt> = {}): Attempt {
  return { id: "a", studentId: "s", passageId: "p", at: "2026-01-02T00:00:00Z", words: [], unclear: false, accuracy: 0.5, correctWords: 10, reached: 20, wcpm, spanSec: 30, hesitations: 0, style: "word", punctuation: { hit: 1, total: 1 }, pitch: "none", comprehension: 0.4, diagnosis: "speed", levelAssigned: "story", alignment: [], practiceWord: "x", ...extra } as Attempt;
}

describe("weekly plan", () => {
  it("puts reading first when speed and comprehension are low", () => {
    const db = { ...base, attempts: [attempt(40)] };
    const plan = weeklyPlan(student, db);
    expect(plan).toHaveLength(3);
    expect(plan.every((session) => session.minutes === 10)).toBe(true);
    expect(plan[0].kind).toBe("reading");
    expect(weeklyPlan(student, db)).toEqual(plan);
  });
  it("lists a child who meets the grade target, and growth against the class", () => {
    const strong = attempt(160, { accuracy: 0.99, comprehension: 0.9, at: "2026-02-01T00:00:00Z" });
    const early = attempt(100, { id: "e", at: "2026-01-01T00:00:00Z", accuracy: 0.99, comprehension: 0.9 });
    const db = { ...base, attempts: [early, strong] };
    expect(stretchStudents(db).map((item) => item.id)).toEqual(["s"]);
    expect(termGrowth(student, db.attempts)).toBe(60);
    expect(classMedianGrowth(db)).toBe(60);
  });
});
