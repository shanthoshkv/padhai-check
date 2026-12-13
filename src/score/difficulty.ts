import { isCommon } from "../content/common";
import type { Passage } from "../types";
import { syllables } from "./syllables";

export interface Difficulty {
  words: number;
  aksharasPerWord: number;
  wordsPerSentence: number;
  longWordRatio: number;
  rareWordRatio: number;
}

function tokens(text: string): string[] {
  return text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
}

function sentences(text: string): string[] {
  const parts = text.split(/[.?!।]+/).map((part) => part.trim()).filter(Boolean);
  return parts.length ? parts : [text];
}

export function difficulty(p: Passage): Difficulty {
  const words = tokens(p.text);
  const sents = sentences(p.text);
  const counts = words.map((word) => syllables(word, p.lang).length);
  const n = words.length || 1;
  const aksharasPerWord = words.length ? counts.reduce((sum, count) => sum + count, 0) / words.length : 0;
  const long = words.filter((word, i) => counts[i] >= 3 || [...word].length >= 8).length;
  const rare = words.filter((word) => !isCommon(p.lang, word)).length;
  return {
    words: words.length,
    aksharasPerWord,
    wordsPerSentence: words.length / sents.length,
    longWordRatio: long / n,
    rareWordRatio: words.length ? rare / words.length : 0,
  };
}

// provisional: calibrate with teachers
/** Weighted difficulty mapped onto grades 1–10. */
export function estimateGrade(p: Passage): number {
  const d = difficulty(p);
  const raw =
    d.words * 0.045 +
    d.aksharasPerWord * 0.55 +
    d.wordsPerSentence * 0.18 +
    d.longWordRatio * 1.4 +
    d.rareWordRatio * 1.1;
  return Math.min(10, Math.max(1, Math.round(raw)));
}
