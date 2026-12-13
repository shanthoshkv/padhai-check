import { describe, expect, it } from "vitest";
import type { Attempt, DB, Passage, Student } from "../types";
import { newWordsThisWeek, wordBank } from "./words";

const student: Student = { id: "s", name: "A", aliases: [], lang: "en", problemSounds: [] };
const passage = { id: "p", lang: "en", level: "story", title: "T", text: "The shade.", glossary: [{ word: "shade", meaning: "a cool place" }, { word: "the", meaning: "function" }] } as Passage;
const attempt = { id: "a", studentId: "s", passageId: "p", alignment: [{ word: "sapling", status: "substituted" }, { word: "and", status: "skipped" }] } as Attempt;

describe("word bank", () => {
  it("keeps glossary and missed content words", () => {
    const db = { students: [student], passages: [passage], attempts: [attempt], cards: [] } as unknown as DB;
    const words = wordBank(student, db).map((word) => word.word);
    expect(words).toContain("shade");
    expect(words).toContain("sapling");
    expect(words).not.toContain("the");
    expect(words).not.toContain("and");
  });
  it("counts cards added this week", () => {
    const now = Date.parse("2026-06-10T00:00:00Z");
    const cards = [
      { studentId: "s", added: "2026-06-08T00:00:00Z" },
      { studentId: "s", added: "2026-05-01T00:00:00Z" },
      { studentId: "other", added: "2026-06-08T00:00:00Z" },
    ];
    expect(newWordsThisWeek(cards as never, "s", now)).toBe(1);
  });
});
