import { describe, expect, it } from "vitest";
import type { AlignedToken } from "../types";
import { MONOTONE_SEMITONES, scoreProsody } from "./prosody";

function flat(n = 20): { t: number; rms: number; f0: number | null }[] {
  return Array.from({ length: n }, (_, i) => ({ t: i * 0.05, rms: 0.08, f0: 200 }));
}

const base = { wcpm: 80, targetWcpm: 90, pauseRatio: 0.8, hesitations: 0, noiseRms: 0.01 };

describe("prosody", () => {
  it("hears a flat F0 as monotone", () => {
    const score = scoreProsody({ ...base, frames: flat(), tokens: [] });
    expect(score.semitoneRange).toBeLessThan(MONOTONE_SEMITONES);
    expect(score.mfs.expr).toBeLessThanOrEqual(2);
  });

  it("counts a rising tail on a question", () => {
    const tokens: AlignedToken[] = [
      { word: "Did", punct: "", status: "correct", start: 0, end: 0.3 },
      { word: "you", punct: "?", status: "correct", start: 0.4, end: 0.8, pitchRise: true },
    ];
    const score = scoreProsody({ ...base, frames: flat(), tokens });
    expect(score.qRise).toBe(1);
  });

  it("flags a quiet last third", () => {
    const frames = Array.from({ length: 30 }, (_, i) => ({
      t: i * 0.05,
      rms: i < 20 ? 0.1 : 0.02,
      f0: 220,
    }));
    expect(scoreProsody({ ...base, frames, tokens: [] }).trailsOff).toBe(true);
  });
});
