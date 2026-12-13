import type { Passage } from "../types";
import { codePoints, wordsMatch } from "./normalize";

const words = (s: string) => s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** Fraction of key content words (question keywords + longest passage words) found in the retelling. */
export function retellScore(transcript: string, passage: Passage): number {
  const min = /[a-z]/i.test(passage.text) ? 5 : 4;
  // ponytail: "long word" stands in for noun/content word; no POS tagging or stopword list per language.
  const long = [...new Set(words(passage.text).filter((w) => codePoints(w).length >= min))]
    .sort((a, b) => codePoints(b).length - codePoints(a).length)
    .slice(0, 8);
  const keys = [...(passage.questions ?? []).map((q) => q.keywords[0]).filter(Boolean), ...long];
  const heard = words(transcript);
  if (!keys.length) return 0;
  return keys.filter((k) => heard.some((h) => wordsMatch(h, k))).length / keys.length;
}
