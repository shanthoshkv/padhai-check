import { describe, expect, it } from "vitest";
import { buildSeed } from "../seed";
import type { Level, Passage } from "../types";
import { tokenizePassage } from "./align";
import { suggestNext } from "./curriculum";
import { generatePractice } from "./generate";

const db = buildSeed();
const ravi = db.students[0];

describe("suggestNext", () => {
  it("picks passage at assigned level, preferring sound overlap and unread", () => {
    const level: Level = "sentences";
    const base = { ...db, attempts: [{ ...db.attempts.find((a) => a.studentId === ravi.id)!, levelAssigned: level }] };
    const other: Passage = { id: "kn-s2", lang: "kn", level, title: "x", text: "ಅಮ್ಮ ಬಂದರು.", grade: 2 };
    const withOverlap: Passage = { ...other, id: "kn-s3", text: "ಕ್ಷ ಮನೆ.", sounds: ["ಕ್ಷ"] };
    const pick = suggestNext(ravi, { ...base, passages: [...base.passages, other, withOverlap] });
    expect(pick?.id).toBe("kn-s3");
    expect(suggestNext(ravi, base)?.level).toBe(level);
  });
  it("falls back to a nearby level", () => {
    const only = db.passages.filter((p) => p.lang === "kn" && p.level === "story");
    expect(suggestNext(ravi, { ...db, passages: only })?.level).toBe("story");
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
