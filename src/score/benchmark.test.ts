import { describe, expect, it } from "vitest";
import type { AlignedToken, Attempt, TokenStatus } from "../types";
import { benchmark, coaching, recount, trust } from "./benchmark";

const tok = (status: TokenStatus, teacherStatus?: TokenStatus): AlignedToken => ({ word: "w", punct: "", status, teacherStatus });
const att = (alignment: AlignedToken[], reviewed = true): Attempt =>
  ({ alignment, reviewed, spanSec: 60 }) as unknown as Attempt;

describe("benchmark", () => {
  it("is empty with no reviewed attempts", () => {
    const r = benchmark([{ attempt: att([tok("correct")], false), lang: "hi" }]);
    expect(r.attempts).toBe(0);
    expect(r.agreement).toBeNull();
  });
  it("computes agreement, precision, recall, wcpm diff", () => {
    // machine: C C S K ; human: C S S C  -> agree 2/4, tp1 fp1 fn1
    const a = att([tok("correct"), tok("correct", "substituted"), tok("substituted", "substituted"), tok("skipped", "correct")]);
    const r = benchmark([{ attempt: a, lang: "kn" }]);
    expect(r.words).toBe(4);
    expect(r.agreement).toBe(0.5);
    expect(r.precision).toBe(0.5);
    expect(r.recall).toBe(0.5);
    expect(r.confusion.correct.substituted).toBe(1);
    expect(r.byLang.kn?.words).toBe(4);
    expect(r.wcpmMeanDiff).toBe(0); // 2 correct both ways
  });
  it("recount matches wcpm formula", () => {
    expect(recount([tok("correct"), tok("unread")], 30, (t) => t.status)).toMatchObject({ reached: 1, correctWords: 1, wcpm: 2 });
  });
  it("trust flags low n and is null-safe", () => {
    const t = trust(benchmark([{ attempt: att([tok("correct"), tok("correct", "substituted")]), lang: "kn" }]));
    expect(t).toMatchObject({ pct: 50, n: 2, langs: [{ lang: "kn", pct: 50, n: 2, low: true }] });
    expect(trust(benchmark([])).pct).toBeNull();
  });
  it("coaching groups disagreements by error type", () => {
    const c = coaching([att([tok("skipped", "correct"), tok("substituted", "correct"), tok("correct", "selfCorrected"), tok("correct")])]);
    expect(c.teacherLenient).toEqual({ skipped: 1, substituted: 1 });
    expect(c.machineLenient).toEqual({ selfCorrected: 1 });
  });
});
