import type { AlignedToken, Attempt, Lang, TokenStatus } from "../types";

export const STATUSES: TokenStatus[] = ["correct", "substituted", "skipped", "selfCorrected", "unread"];

const isError = (status: TokenStatus) => status !== "correct" && status !== "selfCorrected";
export const effective = (token: AlignedToken): TokenStatus => token.teacherStatus ?? token.status;

/** Accuracy / correct count / wcpm from `pick(token)` statuses; same formulas as the scorer. */
export function recount(alignment: AlignedToken[], spanSec: number, pick: (token: AlignedToken) => TokenStatus) {
  const reached = alignment.filter((token) => pick(token) !== "unread").length;
  const correctWords = alignment.filter((token) => !isError(pick(token))).length;
  return {
    reached,
    correctWords,
    accuracy: reached ? correctWords / reached : 0,
    wcpm: correctWords / ((spanSec || 0.3) / 60),
  };
}

export interface Tally {
  attempts: number;
  words: number;
  agree: number;
  tp: number;
  fp: number;
  fn: number;
}

export interface BenchmarkResult extends Tally {
  agreement: number | null;
  precision: number | null;
  recall: number | null;
  confusion: Record<TokenStatus, Record<TokenStatus, number>>; // [machine][human]
  byLang: Partial<Record<Lang, Tally & { agreement: number | null }>>;
  /** Mean over attempts of (machine wcpm - corrected wcpm), and mean absolute difference. */
  wcpmMeanDiff: number | null;
  wcpmMeanAbsDiff: number | null;
}

const ratio = (a: number, b: number) => (b ? a / b : null);
const blank = (): Tally => ({ attempts: 0, words: 0, agree: 0, tp: 0, fp: 0, fn: 0 });

export function benchmark(items: { attempt: Attempt; lang: Lang }[]): BenchmarkResult {
  const total = blank();
  const langs: Partial<Record<Lang, Tally>> = {};
  const confusion = Object.fromEntries(
    STATUSES.map((a) => [a, Object.fromEntries(STATUSES.map((b) => [b, 0]))]),
  ) as BenchmarkResult["confusion"];
  let diff = 0;
  let abs = 0;
  let n = 0;
  for (const { attempt, lang } of items) {
    if (!attempt.reviewed) continue;
    const part = (langs[lang] ??= blank());
    for (const tally of [total, part]) tally.attempts++;
    for (const token of attempt.alignment) {
      const machine = token.status;
      const human = effective(token);
      if (machine === "unread" && human === "unread") continue;
      confusion[machine][human]++;
      for (const tally of [total, part]) {
        tally.words++;
        if (machine === human || (!isError(machine) && !isError(human))) tally.agree++;
        if (isError(machine) && isError(human)) tally.tp++;
        else if (isError(machine)) tally.fp++;
        else if (isError(human)) tally.fn++;
      }
    }
    const m = recount(attempt.alignment, attempt.spanSec, (t) => t.status).wcpm;
    const h = recount(attempt.alignment, attempt.spanSec, effective).wcpm;
    diff += m - h;
    abs += Math.abs(m - h);
    n++;
  }
  const byLang: BenchmarkResult["byLang"] = {};
  for (const [lang, tally] of Object.entries(langs) as [Lang, Tally][]) {
    byLang[lang] = { ...tally, agreement: ratio(tally.agree, tally.words) };
  }
  return {
    ...total,
    agreement: ratio(total.agree, total.words),
    precision: ratio(total.tp, total.tp + total.fp),
    recall: ratio(total.tp, total.tp + total.fn),
    confusion,
    byLang,
    wcpmMeanDiff: ratio(diff, n),
    wcpmMeanAbsDiff: ratio(abs, n),
  };
}

export interface Coaching {
  /** Teacher marked correct, machine flagged an error, by machine's error type. */
  teacherLenient: Partial<Record<"substituted" | "skipped" | "selfCorrected", number>>;
  /** Teacher marked an error, machine said correct, by teacher's error type. */
  machineLenient: Partial<Record<"substituted" | "skipped" | "selfCorrected", number>>;
}

/** Where teacher and machine disagree on right/wrong, grouped by error type. Coaching, not blame. */
export function coaching(attempts: Attempt[]): Coaching {
  const out: Coaching = { teacherLenient: {}, machineLenient: {} };
  const bump = (o: Coaching["teacherLenient"], k: TokenStatus) => {
    if (k === "substituted" || k === "skipped" || k === "selfCorrected") o[k] = (o[k] ?? 0) + 1;
  };
  for (const a of attempts) {
    if (!a.reviewed) continue;
    for (const t of a.alignment) {
      const m = t.status;
      const h = effective(t);
      if (m === h) continue;
      if (h === "correct" && m !== "unread") bump(out.teacherLenient, m);
      else if (m === "correct" && h !== "unread") bump(out.machineLenient, h);
    }
  }
  return out;
}

export const LOW_N = 50;

/** Trust meter: share of words where the app agrees with the teacher's ear, overall and per language. */
export function trust(r: BenchmarkResult) {
  return {
    pct: r.agreement === null ? null : Math.round(r.agreement * 100),
    n: r.words,
    langs: (Object.entries(r.byLang) as [Lang, NonNullable<BenchmarkResult["byLang"][Lang]>][]).map(([lang, t]) => ({
      lang,
      pct: t.agreement === null ? null : Math.round(t.agreement * 100),
      n: t.words,
      low: t.words < LOW_N,
    })),
  };
}
