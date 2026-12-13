import { describe, expect, it } from "vitest";
import { GRADED } from "./graded";

describe("graded passages", () => {
  it("has two original passages for grades 4–8 in en, hi and kn", () => {
    const main = GRADED.filter((p) => p.genre === "narrative" || p.genre === "expository");
    expect(main).toHaveLength(30);
    for (const lang of ["en", "hi", "kn"] as const) {
      for (let grade = 4; grade <= 8; grade++) {
        const rows = main.filter((p) => p.lang === lang && p.grade === grade);
        expect(rows.map((p) => p.genre).sort()).toEqual(["expository", "narrative"]);
        for (const row of rows) {
          expect(row.level).toBe("story");
          expect(row.questions).toHaveLength(3);
          expect(row.glossary?.length).toBeGreaterThanOrEqual(3);
        }
      }
    }
    expect(new Set(GRADED.map((p) => p.id)).size).toBe(GRADED.length);
  });
});