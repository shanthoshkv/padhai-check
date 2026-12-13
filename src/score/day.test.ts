import { describe, expect, it } from "vitest";
import type { AlignedToken, Attempt, DB, Student } from "../types";
import { checkedToday, doubtful, lastSchoolDay, pickToday } from "./day";
import { goodNews } from "./goodNews";
import { matsFor } from "./mats";

const stu = (id: string): Student => ({ id, name: id, aliases: [], lang: "en", problemSounds: [] });
const check = (studentId: string, at: string, extra: Partial<Attempt> = {}): Attempt =>
  ({ studentId, at, unclear: false, source: "check", wcpm: 40, correctWords: 20, levelAssigned: "words", practiceWord: "cat", alignment: [], words: [], ...extra }) as Attempt;

function db(students: Student[], attempts: Attempt[] = [], absences: DB["absences"] = []): DB {
  return { version: 1, demoMode: true, students, passages: [], attempts, notes: [], variants: [], visits: [], absences, practices: [] };
}

describe("pickToday", () => {
  const day = "2026-03-16";
  it("gives a new class the first five in roll order", () => {
    const students = ["a", "b", "c", "d", "e", "f"].map(stu);
    expect(pickToday(db(students), day).map((s) => s.id)).toEqual(["a", "b", "c", "d", "e"]);
  });
  it("returns a class of 3 whole", () => {
    expect(pickToday(db(["a", "b", "c"].map(stu)), day)).toHaveLength(3);
  });
  it("returns nobody when everyone is absent", () => {
    const students = ["a", "b"].map(stu);
    const absences = students.map((s) => ({ id: s.id, studentId: s.id, at: `${day}T08:00:00` }));
    expect(pickToday(db(students, [], absences), day)).toEqual([]);
  });
  it("replaces a child marked absent and keeps the rest", () => {
    const students = ["a", "b", "c", "d", "e", "f"].map(stu);
    const absences = [{ id: "x", studentId: "a", at: `${day}T09:00:00` }];
    expect(pickToday(db(students, [], absences), day).map((s) => s.id)).toEqual(["b", "c", "d", "e", "f"]);
  });
  it("stays the same after a clear check today", () => {
    const students = ["a", "b", "c", "d", "e", "f"].map(stu);
    const before = pickToday(db(students), day).map((s) => s.id);
    const after = pickToday(db(students, [check("a", `${day}T10:00:00`)]), day).map((s) => s.id);
    expect(after).toEqual(before);
    expect(checkedToday(db(students, [check("a", `${day}T10:00:00`)]), "a", day)).toBe(true);
  });
  it("does not count an unclear check as done", () => {
    const students = [stu("a")];
    expect(checkedToday(db(students, [check("a", `${day}T10:00:00`, { unclear: true })]), "a", day)).toBe(false);
  });
  it("hears a never-checked child before a warned one", () => {
    const students = [stu("old"), stu("new")];
    const attempts = [check("old", "2026-03-01T10:00:00", { wcpm: 10 }), check("old", "2026-03-02T10:00:00", { wcpm: 10 }), check("old", "2026-03-03T10:00:00", { wcpm: 11 })];
    expect(pickToday(db(students, attempts), day)[0].id).toBe("new");
  });
  it("is the same list for the same input", () => {
    const base = db(["c", "a", "b"].map(stu));
    expect(pickToday(base, day).map((s) => s.id)).toEqual(pickToday(base, day).map((s) => s.id));
  });
});

describe("lastSchoolDay", () => {
  it("steps back over the weekend", () => {
    expect(lastSchoolDay("2026-03-16")).toBe("2026-03-13");
  });
});

describe("doubtful", () => {
  it("ranks by confidence then hesitation and falls back when words are gone", () => {
    const alignment = [
      { word: "a", status: "substituted", start: 1, end: 1.2 },
      { word: "b", status: "skipped", start: 2, end: 2.2, hesitationBefore: true },
      { word: "c", status: "correct", start: 3, end: 3.2 },
    ] as AlignedToken[];
    const withWords = doubtful({ alignment, words: [{ text: "a", start: 1, end: 1.2, confidence: 0.9 }, { text: "b", start: 2, end: 2.2, confidence: 0.2 }] } as unknown as Attempt);
    expect(withWords.map((t) => t.word)).toEqual(["b", "a"]);
    const bare = doubtful({ alignment, words: [] } as unknown as Attempt);
    expect(bare[0].word).toBe("b");
  });
});

describe("goodNews", () => {
  it("covers a first check, an improvement, and a drop", () => {
    const s = stu("Meena");
    const first = goodNews(db([s], [check("Meena", "2026-03-16T10:00:00")]), "Meena");
    expect(first?.text).toContain("read today");
    const up = goodNews(db([s], [check("Meena", "2026-03-10T10:00:00", { correctWords: 10 }), check("Meena", "2026-03-16T10:00:00", { correctWords: 14 })]), "Meena");
    expect(up?.text).toContain("4 more words");
    const drop = goodNews(db([s], [check("Meena", "2026-03-10T10:00:00", { correctWords: 20, levelAssigned: "sentences" }), check("Meena", "2026-03-16T10:00:00", { correctWords: 8, levelAssigned: "words" })]), "Meena");
    expect(drop?.text).toContain("read today");
    expect(drop?.text).not.toMatch(/8|fewer|drop|slow/i);
  });
});

describe("matsFor", () => {
  it("puts an unchecked child in a group and names three mats", () => {
    const students = [stu("a"), stu("b")];
    const attempts = [check("a", "2026-03-01T10:00:00", { diagnosis: "speed" } as Partial<Attempt>)];
    const mats = matsFor(db(students, attempts), "2026-03-16");
    expect(mats).toHaveLength(1);
    expect(mats[0].students.map((s) => s.id).sort()).toEqual(["a", "b"]);
    expect(["Parrots", "Tigers", "Elephants"]).toContain(mats[0].animal);
  });
});
