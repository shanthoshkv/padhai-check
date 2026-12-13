import { describe, expect, it } from "vitest";
import { tierWords } from "./vocab";

describe("tier words", () => {
  it("has 30 words with meanings for each grade in en, hi and kn", () => {
    for (const lang of ["en", "hi", "kn"] as const) {
      for (let grade = 1; grade <= 10; grade++) {
        const rows = tierWords(lang, grade);
        expect(rows, `${lang} ${grade}`).toHaveLength(30);
        expect(new Set(rows.map((row) => row.word)).size).toBe(30);
        expect(rows.every((row) => row.meaning.length > 0)).toBe(true);
      }
    }
  });
});