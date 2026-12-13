import type { Attempt } from "../types";
import { ASER_LEVELS, aserLevel, nipunTarget } from "./aser";

export interface Stamp {
  id: string;
  label: string;
  at?: string;
}

/** Milestone stamps from a child's checks (oldest first). `at` set means earned. */
export function passport(checks: Attempt[], grade?: number, mastered?: number): Stamp[] {
  const firstWhere = (f: (a: Attempt, i: number) => boolean) => checks.find(f)?.at;
  const idx = (a: Attempt) => ASER_LEVELS.indexOf(aserLevel(a.levelAssigned, a.accuracy));
  const out: Stamp[] = ASER_LEVELS.slice(1).map((name, k) => ({
    id: `aser-${name}`,
    label: `${name} level`,
    at: firstWhere((a) => idx(a) >= k + 1),
  }));
  const target = nipunTarget(grade);
  out.push({ id: "nipun", label: `NIPUN ${target} WCPM`, at: firstWhere((a) => a.wcpm >= target) });
  const base = checks[0]?.wcpm ?? 0;
  for (const g of [10, 20]) out.push({ id: `gain-${g}`, label: `+${g} WCPM`, at: checks.length ? firstWhere((a, i) => i > 0 && a.wcpm - base >= g) : undefined });
  let run = 0;
  let streak: string | undefined;
  checks.forEach((a, i) => {
    run = i > 0 && a.wcpm > checks[i - 1].wcpm ? run + 1 : 0;
    if (run >= 3 && !streak) streak = a.at;
  });
  out.push({ id: "streak", label: "3 improving in a row", at: streak });
  if (mastered !== undefined) out.push({ id: "words", label: "200 words mastered", at: mastered >= 200 ? checks[checks.length - 1]?.at : undefined });
  return out;
}
