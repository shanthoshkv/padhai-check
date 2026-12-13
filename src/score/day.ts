import type { AlignedToken, Attempt, DB, Student } from "../types";
import { LEVELS } from "../types";
import { dayKey } from "./habit";

const clear = (a: Attempt) => !a.unclear && a.source !== "practice";

export { checkedToday, dayHash, lastSchoolDay, onDay, pickToday } from "./pick";

/** Words that are not correct. Lowest confidence, then hesitation. */
export function doubtful(attempt: Attempt): AlignedToken[] {
  const bad = attempt.alignment.filter((t) => (t.teacherStatus ?? t.status) !== "correct");
  const conf = (t: AlignedToken): number | null => {
    if (t.start == null) return null;
    const word = attempt.words.find((item) => item.start === t.start);
    return word ? word.confidence : null;
  };
  const any = bad.some((t) => conf(t) != null);
  return [...bad]
    .sort((a, b) => {
      if (any) {
        const gap = (conf(a) ?? 1) - (conf(b) ?? 1);
        if (gap) return gap;
      }
      return (a.hesitationBefore ? 0 : 1) - (b.hesitationBefore ? 0 : 1);
    })
    .slice(0, 3);
}

export function movedUp(db: DB, now = Date.now()): Student[] {
  const from = now - 7 * 86400000;
  return db.students.filter((student) => {
    const mine = db.attempts.filter((a) => a.studentId === student.id && clear(a)).sort((a, b) => +new Date(a.at) - +new Date(b.at));
    const before = mine.filter((a) => +new Date(a.at) < from).at(-1);
    const during = mine.filter((a) => +new Date(a.at) >= from).at(-1);
    return !!before && !!during && LEVELS.indexOf(during.levelAssigned) > LEVELS.indexOf(before.levelAssigned);
  });
}

/** Class days with a clear check since 1 June. Not per child. */
export function treeLeaves(db: DB, now = new Date()): number {
  const year = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  const start = +new Date(year, 5, 1);
  return new Set(db.attempts.filter((a) => clear(a) && +new Date(a.at) >= start).map((a) => dayKey(new Date(a.at)))).size;
}

export function levelSpread(db: DB): Record<string, number> {
  const out: Record<string, number> = {};
  for (const student of db.students) {
    const a = db.attempts.filter((x) => x.studentId === student.id && clear(x)).sort((x, y) => +new Date(y.at) - +new Date(x.at))[0];
    const key = a?.levelAssigned ?? "not yet";
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

export function checkedThisWeek(db: DB, now = Date.now()): number {
  const from = now - 7 * 86400000;
  return new Set(db.attempts.filter((a) => clear(a) && +new Date(a.at) >= from).map((a) => a.studentId)).size;
}
