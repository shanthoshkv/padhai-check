import type { Attempt, Lang } from "../types";
import { benchmark } from "./benchmark";
import { pairKey } from "./align";

export const MIN_PAIR = 3;
export type Item = { attempt: Attempt; lang: Lang };
export interface Calibration {
  /** Accepted "heard>expected" keys, pass as `accepted` to scoreReading/alignReading. */
  accepted: Set<string>;
  pairs: { heard: string; word: string; count: number }[];
  /** Teacher corrections the pairs come from (the "N" in "Calibrated from N teacher corrections"). */
  n: number;
}

/** Learn heard>expected pairs a teacher marked correct on a substituted word at least MIN_PAIR times. */
export function learn(attempts: Attempt[], min = MIN_PAIR): Calibration {
  const seen = new Map<string, { heard: string; word: string; count: number }>();
  for (const a of attempts) {
    if (!a.reviewed) continue;
    for (const t of a.alignment) {
      if (t.status !== "substituted" || t.teacherStatus !== "correct" || !t.heard) continue;
      const key = pairKey(t.heard, t.word);
      const e = seen.get(key) ?? { heard: t.heard, word: t.word, count: 0 };
      e.count++;
      seen.set(key, e);
    }
  }
  const keep = [...seen.entries()].filter(([, e]) => e.count >= min);
  return { accepted: new Set(keep.map(([k]) => k)), pairs: keep.map(([, e]) => e), n: keep.reduce((s, [, e]) => s + e.count, 0) };
}

/** Per-language calibration from all reviewed attempts (derived on the fly, nothing stored). */
/** Calibration for new checks in `lang`, learned from the teacher-reviewed attempts in the DB. */
export function calibrationFor(db: { attempts: Attempt[]; passages: { id: string; lang: Lang }[] }, lang: Lang): Calibration {
  const reviewed = db.attempts.filter((a) => a.reviewed && a.source !== "practice" && !a.unclear && db.passages.find((p) => p.id === a.passageId)?.lang === lang);
  return learn(reviewed);
}

export const learnByLang =(items: Item[], min = MIN_PAIR) => {
  const out: Partial<Record<Lang, Calibration>> = {};
  for (const lang of new Set(items.map((i) => i.lang))) out[lang] = learn(items.filter((i) => i.lang === lang).map((i) => i.attempt), min);
  return out;
};

/** Re-score substituted words the calibration accepts; teacher labels untouched. */
export function apply(attempt: Attempt, cal: Calibration): Attempt {
  return {
    ...attempt,
    alignment: attempt.alignment.map((t) =>
      t.status === "substituted" && t.heard && cal.accepted.has(pairKey(t.heard, t.word)) ? { ...t, status: "correct" } : t,
    ),
  };
}

export interface CalReport { lang: Lang; words: number; before: number | null; after: number | null; pairs: number; n: number; low: boolean }

/** Leave-one-out: each reviewed attempt is re-scored with a calibration learned from the OTHER attempts of its language. */
export function calibrationReport(items: Item[], lowN: number, min = MIN_PAIR): CalReport[] {
  const reviewed = items.filter((i) => i.attempt.reviewed);
  const full = learnByLang(reviewed, min);
  return [...new Set(reviewed.map((i) => i.lang))].map((lang) => {
    const mine = reviewed.filter((i) => i.lang === lang);
    const rest = (k: number) => mine.filter((_, j) => j !== k).map((i) => i.attempt);
    const before = benchmark(mine).byLang[lang];
    const after = benchmark(mine.map((i, k) => ({ lang, attempt: apply(i.attempt, learn(rest(k), min)) }))).byLang[lang];
    return { lang, words: before?.words ?? 0, before: before?.agreement ?? null, after: after?.agreement ?? null, pairs: full[lang]!.pairs.length, n: full[lang]!.n, low: (before?.words ?? 0) < lowN };
  });
}
