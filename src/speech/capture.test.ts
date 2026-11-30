import { describe, expect, it } from "vitest";
import { pitchRose, voicedBursts } from "./capture";

describe("capture", () => {
  it("merges voiced frames into bursts", () => {
    const bursts = voicedBursts([
      { t: 0, rms: 0.01 },
      { t: 0.05, rms: 0.05 },
      { t: 0.1, rms: 0.06 },
      { t: 0.15, rms: 0.01 },
      { t: 0.4, rms: 0.08 },
    ]);
    expect(bursts).toHaveLength(2);
    expect(bursts[0].start).toBe(0.05);
  });

  it("hears a rise in pitch", () => {
    expect(pitchRose([100, 100, 102, 100, 140, 150, 155])).toBe(true);
    expect(pitchRose([120, 118, 121, 119, 120, 118])).toBe(false);
  });
});
