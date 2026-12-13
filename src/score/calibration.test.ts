import { describe, expect, it } from "vitest";
import type { AlignedToken, Attempt } from "../types";
import { learn, apply, calibrationReport } from "./calibration";
import { alignReading, tokenizePassage } from "./align";

const sub = (): AlignedToken => ({ word: "paanee", punct: "", status: "substituted", heard: "pnni", teacherStatus: "correct" });
const ok = (): AlignedToken => ({ word: "ghar", punct: "", status: "correct" });
const att = (n: number): Attempt => ({ reviewed: true, spanSec: 60, alignment: [...Array(n).fill(0).map(sub), ok()] }) as unknown as Attempt;

describe("calibration", () => {
  it("learns a pair after 3 corrections, not 2", () => {
    expect(learn([att(2)]).pairs).toEqual([]);
    const c = learn([att(2), att(1)]);
    expect(c.pairs).toEqual([{ heard: "pnni", word: "paanee", count: 3 }]);
    expect(c.n).toBe(3);
  });
  it("alignReading accepts the learned pair", () => {
    const c = learn([att(3)]);
    const toks = tokenizePassage("paanee");
    const w = [{ text: "pnni", start: 0, end: 1, confidence: 1 }];
    expect(alignReading(toks, w)[0].status).toBe("substituted");
    expect(alignReading(toks, w, [], c.accepted)[0].status).toBe("correct");
    expect(apply(att(1), c).alignment[0].status).toBe("correct");
  });
  it("leave-one-out does not leak and calibration helps when pattern repeats", () => {
    const r3 = calibrationReport([att(1), att(1), att(1)].map((attempt) => ({ attempt, lang: "hi" as const })), 1)[0];
    expect(r3.after).toBe(r3.before);
    const r5 = calibrationReport([1, 2, 3, 4, 5].map((i) => ({ attempt: att(i), lang: "hi" as const })), 1)[0];
    expect(r5.after!).toBeGreaterThan(r5.before!);
  });
});
