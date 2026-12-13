import { describe, expect, it } from "vitest";
import { buildItems } from "./build";

const LANGS = ["en", "hi", "kn"] as const;
const EXAMS = ["jnvst", "nmms", "aissee", "kseat"] as const;

describe("prep items", () => {
  it("builds 40 original items per exam and language", () => {
    for (const exam of EXAMS) {
      for (const lang of LANGS) {
        const items = buildItems(exam, lang, exam.length);
        expect(items).toHaveLength(40);
        expect(new Set(items.map((item) => item.id)).size).toBe(40);
        for (const item of items) {
          expect(item.answer).toBeGreaterThanOrEqual(0);
          expect(item.answer).toBeLessThan(item.options.length);
          expect(item.explanation.trim().length).toBeGreaterThan(0);
          expect(item.options.every((option) => option.trim().length > 0)).toBe(true);
          expect(["kn", "hi", "en", "ta", "te", "mr"]).toContain(item.lang);
        }
      }
    }
  });
  it("changes stems when the exam salt changes", () => {
    const a = buildItems("jnvst", "en", 0).map((item) => item.stem).join("\n");
    const b = buildItems("nmms", "en", 1).map((item) => item.stem).join("\n");
    expect(a).not.toBe(b);
  });
});
