import type { Level } from "../types";

export const NIPUN_WCPM = 60; // Grade 3 target (default)
// verify against NIPUN Bharat guidelines
const NIPUN_BY_GRADE: Record<number, number> = { 1: 30, 2: 45, 3: 60 };
// verify against NIPUN Bharat guidelines
export const nipunTarget = (grade?: number): number => (grade ? NIPUN_BY_GRADE[grade] ?? NIPUN_WCPM : NIPUN_WCPM);
export const ASER_LEVELS = ["Beginner", "Letter", "Word", "Paragraph", "Story"] as const;
export type AserLevel = (typeof ASER_LEVELS)[number];

// ponytail: sentences count as Word; below 60% accuracy the child has not mastered that level.
const BASE: Record<Level, number> = { letters: 1, words: 2, sentences: 2, paragraph: 3, story: 4 };

export function aserLevel(passageLevel: Level, accuracy: number): AserLevel {
  const idx = BASE[passageLevel] ?? 0;
  return ASER_LEVELS[accuracy >= 0.6 ? idx : Math.max(0, idx - 1)];
}

export function aserLine(passageLevel: Level, accuracy: number, wcpm: number, grade?: number): string {
  return `ASER level: ${aserLevel(passageLevel, accuracy)} · NIPUN target ${nipunTarget(grade)} WCPM (${Math.round(wcpm)} now)`;
}
