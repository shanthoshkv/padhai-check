import { describe, expect, it } from "vitest";
import { nextStreak, pickIndex } from "./habit";

describe("speaking habit", () => {
  it("picks the same prompt for a date and grade", () => {
    expect(pickIndex("2026-12-13", 3, 5)).toBe(pickIndex("2026-12-13", 3, 5));
    expect(pickIndex("2026-12-13", 3, 5)).toBeGreaterThanOrEqual(0);
    expect(pickIndex("2026-12-13", 3, 5)).toBeLessThan(5);
  });
  it("keeps a streak on the same day and the next day", () => {
    expect(nextStreak("2026-12-13", "2026-12-13", 4)).toBe(4);
    expect(nextStreak("2026-12-12", "2026-12-13", 4)).toBe(5);
  });
  it("starts again after a missed day", () => {
    expect(nextStreak("2026-12-10", "2026-12-13", 4)).toBe(1);
    expect(nextStreak(undefined, "2026-12-13", 0)).toBe(1);
  });
});
