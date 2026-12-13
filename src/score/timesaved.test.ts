import { describe, expect, it } from "vitest";
import { hm, timeSaved } from "./timesaved";

describe("timeSaved", () => {
  it("counts per child and per round, ignores practice", () => {
    const a = [
      { at: "2026-01-05T09:00:00Z", source: "check" as const },
      { at: "2026-01-05T09:10:00Z", source: "check" as const },
      { at: "2026-01-06T09:00:00Z", source: "check" as const },
      { at: "2026-01-06T09:00:00Z", source: "practice" as const },
    ];
    expect(timeSaved(a)).toEqual({ paperMin: 3 * 4 + 2 * 15, appMin: 4.5, savedMin: 37.5 });
    expect(timeSaved([])).toEqual({ paperMin: 0, appMin: 0, savedMin: 0 });
  });
  it("formats", () => {
    expect(hm(370)).toBe("6 h 10 min");
    expect(hm(300)).toBe("5 h");
    expect(hm(45)).toBe("45 min");
  });
});
