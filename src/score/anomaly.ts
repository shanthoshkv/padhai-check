import type { ClassSummary } from "./school";

const DAY = 86400000;
export const LIMITS = { jump30: 25, perWeek: 3, minN: 10, sustainDays: 14 }; // assumptions: tune with real data

/** Earlier snapshot of the same class; only needed for the jump rules. */
export interface Prev {
  medianWcpm: number;
  at: string;
}

/** Data-quality reasons to double-check a class. Not an accusation; real gains and typos look alike. */
export function anomalyFlags(c: ClassSummary, prevIn?: Prev): string[] {
  const out: string[] = [];
  // An explicit earlier snapshot wins; otherwise the round before the latest one in the class's own history.
  const h = c.history?.length && c.history.length > 1 ? c.history[c.history.length - 2] : undefined;
  const prev = prevIn ?? (h ? { medianWcpm: h.medianWcpm, at: new Date(h.at).toISOString() } : undefined);
  if (prev && c.lastActivity) {
    const days = (+new Date(c.lastActivity) - +new Date(prev.at)) / DAY;
    const gain = c.medianWcpm - prev.medianWcpm;
    if (days > 0 && days <= 30 && gain > LIMITS.jump30) out.push(`Median WCPM rose ${gain} in ${Math.round(days)} days`);
    else if (days >= LIMITS.sustainDays && gain / (days / 7) > LIMITS.perWeek) out.push(`Median WCPM rising over ${LIMITS.perWeek} per week`);
  }
  if (c.assessed >= LIMITS.minN && c.atNipun === c.assessed) out.push(`All ${c.assessed} children at NIPUN`);
  // ponytail: summaries keep only the 5 lowest scores, so "identical" means the lowest 5 all equal the median
  const low = c.attention;
  if (c.assessed >= LIMITS.minN && low.length >= 5 && low.every((a) => a.wcpm === c.medianWcpm)) out.push("Most children have the same WCPM");
  return out;
}

export const schoolFlags = (classes: ClassSummary[]): string[] =>
  classes.flatMap((c) => anomalyFlags(c).map((f) => `${c.className}: ${f}`));
