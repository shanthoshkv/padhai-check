import type { Lang, Level } from "../types";

export const NIPUN_WCPM = 60; // Grade 3 target (default)
// verify against NIPUN Bharat guidelines
const NIPUN_BY_GRADE: Record<number, number> = { 1: 30, 2: 45, 3: 60 };

// Hasbrouck, J. & Tindal, G. (2017). An update to compiled ORF norms (Technical Report 1702).
// Spring 50th percentile, grades 1–6. Grades 7–8 are the 2006 norms reprinted in that report.
// https://www.brtprojects.org/wp-content/uploads/2017/10/techrpt_1702ORFNorms_Fini.pdf
const EN_SPRING_50: Record<number, number> = { 1: 60, 2: 100, 3: 112, 4: 133, 5: 146, 6: 146, 7: 150, 8: 151 };
// provisional: calibrate with teachers — no ORF norm in that report past grade 8
EN_SPRING_50[9] = 155;
EN_SPRING_50[10] = 158;

// Indic scripts count fewer "words" per minute than English. NIPUN for grades 1–3.
// Grades 4–10 are provisional: calibrate with teachers. Do not copy the English table.
const INDIC_WCPM: Record<number, number> = {
  1: 30, 2: 45, 3: 60, 4: 68, 5: 74, 6: 80, 7: 85, 8: 90, 9: 94, 10: 98,
};

export interface GradeTarget {
  wcpm: number;
  accuracy: 0.95;
  comprehension: 0.8;
}

export function gradeTarget(grade: number, lang: Lang): GradeTarget {
  const g = Math.min(10, Math.max(1, Math.round(grade) || 1));
  const wcpm = lang === "en" ? EN_SPRING_50[g] : INDIC_WCPM[g];
  return { wcpm, accuracy: 0.95, comprehension: 0.8 };
}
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
