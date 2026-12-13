import { describe, expect, it } from "vitest";
import { earlyWarnings } from "./warning";
import type { Attempt, Student } from "../types";

const s = (id: string) => ({ id, name: id, aliases: [], lang: "en", problemSounds: [] }) as Student;
const a = (studentId: string, day: number, wcpm: number) => ({ studentId, at: `2026-01-${10 + day}T10:00:00`, wcpm, unclear: false }) as Attempt;

describe("earlyWarnings", () => {
  it("flags flat trend and missed rounds only", () => {
    const attempts = [a("flat", 1, 30), a("flat", 2, 31), a("flat", 3, 32), a("up", 1, 30), a("up", 2, 40), a("up", 3, 50), a("gone", 1, 20), a("new", 2, 20), a("new", 3, 25)];
    const w = earlyWarnings([s("flat"), s("up"), s("gone"), s("new")], attempts);
    expect(w.map((x) => x.student.id)).toEqual(["flat", "gone"]);
  });
});
