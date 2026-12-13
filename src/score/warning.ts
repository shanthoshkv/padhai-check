import type { Attempt, Student } from "../types";

export interface Warning {
  student: Student;
  reason: string;
}

const checks = (attempts: Attempt[]) => attempts.filter((a) => !a.unclear && a.source !== "practice");

export function earlyWarnings(students: Student[], attempts: Attempt[]): Warning[] {
  const all = checks(attempts);
  // ponytail: a "round" = a distinct calendar day with any class check; no scheduled rounds exist. Upgrade if rounds become explicit.
  const rounds = [...new Set(all.map((a) => new Date(a.at).toDateString()))].sort((a, b) => +new Date(a) - +new Date(b)).slice(-2);
  return students.flatMap((student) => {
    const mine = all.filter((a) => a.studentId === student.id).sort((a, b) => +new Date(a.at) - +new Date(b.at));
    const last3 = mine.slice(-3);
    if (last3.length === 3 && last3[2].wcpm - last3[0].wcpm < 3) return [{ student, reason: "Reading speed flat or falling over 3 checks" }];
    if (rounds.length === 2 && !mine.some((a) => rounds.includes(new Date(a.at).toDateString()))) return [{ student, reason: "Missed the last 2 class check rounds" }];
    return [];
  });
}
