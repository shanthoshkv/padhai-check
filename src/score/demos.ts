import type { PassageToken, Word } from "../types";

export type DemoKind = "strong" | "word" | "flat" | "noisy" | "decoding" | "stops";

function push(words: Word[], text: string, start: number, dur: number, confidence: number, pitchRise = false): number {
  words.push({ text, start, end: start + dur, confidence, pitchRise });
  return start + dur;
}

/** Build a timed transcript from a passage. Times are seconds from the start of reading. */
export function synthesize(tokens: PassageToken[], kind: DemoKind): Word[] {
  if (kind === "noisy") {
    return synthesize(tokens, "strong").map((word) => ({ ...word, confidence: 0.28, pitchRise: false }));
  }
  const words: Word[] = [];
  let time = 0.4;
  tokens.forEach((token, index) => {
    if (time > 58) return;
    const selfCorrect = kind === "decoding" && index === 4;
    const substitute =
      kind === "decoding" &&
      (index % 3 === 2 || /[್्]/.test(token.word) || token.word === "field" || token.word === "खेत");
    const confidence = 0.94;
    if (selfCorrect) {
      time = push(words, "ba", time, 0.25, confidence);
      time += 0.15;
      time = push(words, token.word, time, 0.3, confidence, token.punct === "?");
    } else if (substitute) {
      time = push(words, "ba", time, 0.3, confidence);
    } else {
      const dur = kind === "word" ? 0.34 : kind === "flat" ? 0.2 : kind === "strong" ? 0.58 : 0.26;
      time = push(words, token.word, time, dur, confidence, kind === "strong" && token.punct === "?");
    }
    let gap = 0.12;
    if (kind === "word") gap = index === 3 ? 5.6 : index % 5 === 4 ? 1.7 : 0.9;
    if (kind === "flat") gap = 0.1;
    if (kind === "strong" || kind === "decoding") {
      if (token.punct === ",") gap = 0.28;
      if (token.punct === "." || token.punct === "?" || token.punct === "!") gap = 0.55;
    }
    if (kind === "stops") {
      gap = token.punct === "," ? 0.08 : token.punct ? 0.55 : 0.12;
    }
    time += gap;
  });
  return words;
}

/** Deterministic pitch and loudness track so demo mode can show expression. */
export function demoFrames(words: Word[], kind: DemoKind = "strong"): { t: number; rms: number; f0: number | null }[] {
  const end = Math.max(1, ...words.map((word) => word.end));
  const frames: { t: number; rms: number; f0: number | null }[] = [];
  for (let step = 0; step <= end; step += 0.05) {
    const t = Math.round(step * 100) / 100;
    const word = words.find((item) => t >= item.start && t <= item.end);
    const late = t > end * 0.67;
    const rms = !word ? 0.004 : kind === "flat" ? 0.05 : late && kind === "word" ? 0.012 : 0.08;
    let f0: number | null = null;
    if (word) {
      f0 = kind === "flat" ? 220 : 180 + Math.round(28 * Math.sin(t * 4));
      if (word.pitchRise && t > (word.start + word.end) / 2) f0 += 80;
    }
    frames.push({ t, rms, f0 });
  }
  return frames;
}

export function demoAnswers(keywords: string[][], kind: DemoKind): string[] {
  if (kind === "noisy") return keywords.map(() => "hmm");
  return keywords.map((row) => row[0] ?? "");
}
