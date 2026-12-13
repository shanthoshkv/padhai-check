import { describe, expect, it } from "vitest";
import { buildSeed } from "../seed";
import type { Attempt, Passage } from "../types";
import { tokenizePassage } from "./align";
import { gradeStep, suggestNext } from "./curriculum";
import { generatePractice } from "./generate";

const db = buildSeed();
const ravi = db.students[0];

describe("suggestNext", () => {
  it("picks unread sound overlap at the current grade", () => {
    const basePassage: Passage = { id: "kn-base", lang: "kn", level: "story", title: "b", text: "ಅಮ್ಮ.", grade: 3, genre: "narrative" };
    const other: Passage = { id: "kn-s2", lang: "kn", level: "story", title: "x", text: "ಅಮ್ಮ ಬಂದರು.", grade: 3, genre: "expository" };
    const withOverlap: Passage = { ...other, id: "kn-s3", text: "ಕ್ಷ ಮನೆ.", sounds: ["ಕ್ಷ"] };
    const attempt = { ...db.attempts.find((a) => a.studentId === ravi.id)!, passageId: "kn-base" };
    const pick = suggestNext(ravi, { ...db, passages: [basePassage, other, withOverlap], attempts: [attempt] });
    expect(pick?.id).toBe("kn-s3");
  });
  it("falls back to a nearby level", () => {
    const only = db.passages.filter((p) => p.lang === "kn" && p.level === "story");
    expect(suggestNext(ravi, { ...db, passages: only })?.level).toBe("story");
  });
});

function bare(id: string, passageId: string, at: string, accuracy: number, wcpm: number, comprehension: number | null): Attempt {
  return {
    id, studentId: ravi.id, passageId, at, accuracy, wcpm, comprehension, unclear: false,
    words: [], correctWords: 1, reached: 1, spanSec: 60, hesitations: 0, style: "phrase",
    punctuation: { hit: 1, total: 1 }, pitch: "none", diagnosis: null, levelAssigned: "story", alignment: [], practiceWord: "",
  };
}

describe("grade step", () => {
  const passages: Passage[] = [4, 5, 7, 8, 10, 1].map((grade) => ({
    id: `en-g${grade}`, lang: "en", level: "story", title: String(grade), text: "The cat sat.", grade,
    genre: grade % 2 ? "expository" : "narrative",
  }));
  const student = { ...ravi, lang: "en" as const };
  const withAttempts = (attempts: Attempt[]) => gradeStep(student, { ...db, passages, attempts, meta: { ...db.meta!, grade: 4 } });

  it("steps up after two checks that meet the grade target", () => {
    const step = withAttempts([
      bare("a", "en-g4", "2026-01-01", 0.97, 140, 0.9),
      bare("b", "en-g4", "2026-01-02", 0.98, 150, 1),
    ]);
    expect(step).toEqual({ grade: 5, move: "up" });
    expect(suggestNext(student, { ...db, passages, attempts: [bare("a", "en-g4", "2026-01-01", 0.97, 140, 0.9), bare("b", "en-g4", "2026-01-02", 0.98, 150, 1)] })?.grade).toBe(5);
  });
  it("does not step past grade 10", () => {
    expect(withAttempts([
      bare("a", "en-g10", "2026-01-01", 0.99, 200, 1),
      bare("b", "en-g10", "2026-01-02", 0.99, 200, 1),
    ]).grade).toBe(10);
  });
  it("steps down after two checks under 90% accuracy", () => {
    expect(withAttempts([
      bare("a", "en-g5", "2026-01-01", 0.7, 40, 0.2),
      bare("b", "en-g5", "2026-01-02", 0.8, 50, 0.2),
    ])).toEqual({ grade: 4, move: "down" });
  });
  it("does not step below grade 1", () => {
    expect(withAttempts([
      bare("a", "en-g1", "2026-01-01", 0.4, 10, 0),
      bare("b", "en-g1", "2026-01-02", 0.5, 12, 0),
    ]).grade).toBe(1);
  });
  it("stays and switches genre when the pair is mixed", () => {
    const attempts = [
      bare("a", "en-g4", "2026-01-01", 0.99, 200, 1),
      bare("b", "en-g4", "2026-01-02", 0.5, 20, 0),
    ];
    expect(withAttempts(attempts)).toEqual({ grade: 4, move: "stay" });
    const alt: Passage = { ...passages[0], id: "en-g4-x", genre: "expository" };
    const pick = suggestNext(student, { ...db, passages: [...passages, alt], attempts });
    expect(pick?.id).toBe("en-g4-x");
  });
  it("stays on a single check", () => {
    expect(withAttempts([bare("a", "en-g7", "2026-01-01", 0.99, 200, 1)])).toEqual({ grade: 7, move: "stay" });
  });
});

describe("generatePractice", () => {
  it("returns only words containing the sound, deterministically", () => {
    const a = generatePractice("ಶ", "kn", db)!;
    expect(generatePractice("ಶ", "kn", db)).toEqual(a);
    const words = tokenizePassage(a.text).map((t) => t.word);
    expect(words.length).toBeGreaterThan(0);
    expect(words.every((w) => w.includes("ಶ"))).toBe(true);
    expect(a).toMatchObject({ practice: true, custom: true, sounds: ["ಶ"] });
  });
  it("sentences reuse real sentences", () => {
    const p = generatePractice("ಶಾಲೆ", "kn", db, "sentences")!;
    expect(p.level).toBe("sentences");
    expect(db.passages.some((x) => x.text.includes(p.text.split(" ")[0]))).toBe(true);
  });
});
