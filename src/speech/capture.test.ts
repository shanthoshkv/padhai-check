import { describe, expect, it } from "vitest";
import { fundamentalHz, pitchRose, voicedBursts } from "./capture";

function sine(hz: number, sampleRate = 16000): Float32Array {
  const buf = new Float32Array(2048);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.sin((2 * Math.PI * hz * i) / sampleRate);
  return buf;
}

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

  it("detects a 300-450 Hz sine (child F0 above the old 400 Hz cap)", () => {
    const mid = fundamentalHz(sine(350), 16000);
    expect(mid).not.toBeNull();
    expect(mid!).toBeGreaterThan(300);
    expect(mid!).toBeLessThan(450);
    const high = fundamentalHz(sine(450), 16000);
    expect(high).not.toBeNull();
    expect(high!).toBeGreaterThan(400);
    expect(high!).toBeLessThan(520);
  });
});
