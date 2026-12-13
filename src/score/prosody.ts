import type { AlignedToken, ProsodySummary } from "../types";
import type { EarFrame } from "../speech/capture";

// Rasinski, T. Multidimensional Fluency Scale: Expression & Volume, Phrasing, Smoothness, Pace (1–4).
// provisional: calibrate with teachers
export const MONOTONE_SEMITONES = 2;
const SOFT_DB = 6;
const TRAIL_DB = 6;
export const RACE_RATIO = 1.4;

export interface ProsodyInput {
  frames: EarFrame[];
  tokens: AlignedToken[];
  wcpm: number;
  targetWcpm: number;
  pauseRatio: number;
  hesitations: number;
  noiseRms: number;
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

function db(a: number, b: number): number {
  if (a <= 0 || b <= 0) return 0;
  return 20 * Math.log10(a / b);
}

function sentences(tokens: AlignedToken[]): AlignedToken[][] {
  const out: AlignedToken[][] = [];
  let cur: AlignedToken[] = [];
  for (const token of tokens) {
    cur.push(token);
    if (token.punct === "." || token.punct === "?" || token.punct === "!") {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

function f0At(frames: EarFrame[], t: number | undefined): number | null {
  if (t == null) return null;
  let best: EarFrame | undefined;
  let gap = 0.2;
  for (const frame of frames) {
    if (!frame.f0) continue;
    const d = Math.abs(frame.t - t);
    if (d < gap) {
      gap = d;
      best = frame;
    }
  }
  return best?.f0 ?? null;
}

function band(score: number): number {
  if (score >= 4) return 4;
  if (score >= 3) return 3;
  if (score >= 2) return 2;
  return 1;
}

export function scoreProsody(input: ProsodyInput): ProsodySummary {
  const voiced = input.frames.filter((frame) => frame.f0 && frame.rms > 0);
  const groups = sentences(input.tokens);
  const ranges: number[] = [];
  let questions = 0;
  let rises = 0;
  let statements = 0;
  let falls = 0;
  for (const group of groups) {
    const pitches = group.flatMap((token) => {
      const hz = f0At(input.frames, token.start);
      return hz ? [hz] : [];
    });
    const fromTokens = pitches.length >= 2 ? pitches : voiced.map((frame) => frame.f0 as number);
    if (fromTokens.length >= 2) {
      const low = percentile(fromTokens, 0.1);
      const high = percentile(fromTokens, 0.9);
      if (low > 0 && high > 0) ranges.push(12 * Math.log2(high / low));
    }
    const end = group[group.length - 1];
    if (end?.punct === "?") {
      questions += 1;
      if (end.pitchRise) rises += 1;
      else {
        const startHz = f0At(input.frames, group[0]?.start);
        const endHz = f0At(input.frames, end.end ?? end.start);
        if (startHz && endHz && endHz > startHz * 1.08) rises += 1;
      }
    }
    if (end?.punct === "." || end?.punct === "!") {
      statements += 1;
      const startHz = f0At(input.frames, group[0]?.start);
      const endHz = f0At(input.frames, end.end ?? end.start);
      if (startHz && endHz && endHz < startHz) falls += 1;
    }
  }
  if (!ranges.length && voiced.length >= 2) {
    const all = voiced.map((frame) => frame.f0 as number);
    const low = percentile(all, 0.1);
    const high = percentile(all, 0.9);
    if (low > 0 && high > 0) ranges.push(12 * Math.log2(high / low));
  }
  const semitoneRange = ranges.length ? ranges.reduce((sum, n) => sum + n, 0) / ranges.length : 0;
  const qRise = questions ? rises / questions : 0;
  const med = percentile(voiced.map((frame) => frame.rms), 0.5);
  const floor = input.noiseRms > 0 ? input.noiseRms : 0.001;
  const volumeDb = med > 0 ? db(med, floor) : 0;
  const third = Math.max(1, Math.floor(voiced.length / 3));
  const early = percentile(voiced.slice(0, third).map((frame) => frame.rms), 0.5);
  const late = percentile(voiced.slice(-third).map((frame) => frame.rms), 0.5);
  const trailsOff = early > 0 && late > 0 && db(early, late) > TRAIL_DB;
  const paceRatio = input.targetWcpm > 0 ? input.wcpm / input.targetWcpm : 1;
  const expr = band((semitoneRange >= 6 ? 2 : semitoneRange >= MONOTONE_SEMITONES ? 1 : 0) + (volumeDb >= 12 ? 2 : volumeDb >= SOFT_DB ? 1 : 0));
  const phrasing = band(input.pauseRatio >= 0.8 ? 4 : input.pauseRatio >= 0.5 ? 3 : input.pauseRatio >= 0.25 ? 2 : 1);
  const smooth = band(input.hesitations <= 0 ? 4 : input.hesitations <= 2 ? 3 : input.hesitations <= 5 ? 2 : 1);
  const pace = band(paceRatio >= 0.8 && paceRatio <= RACE_RATIO ? 4 : paceRatio >= 0.6 && paceRatio <= 1.6 ? 3 : paceRatio > RACE_RATIO ? 1 : 2);
  return {
    mfs: { expr, phrasing, smooth, pace },
    semitoneRange,
    qRise,
    volumeDb,
    trailsOff,
  };
}

export function mfsTotal(p: ProsodySummary): number {
  const m = { ...p.mfs, ...p.teacher };
  return m.expr + m.phrasing + m.smooth + m.pace;
}
