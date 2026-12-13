import type { Attempt, DB, Student } from "../types";
import { gradeTarget } from "./aser";
import { mfsTotal } from "./prosody";

export type PlanKind = "reading" | "echo" | "vocab" | "prep" | "speak";

export interface SessionPlan {
  minutes: number;
  kind: PlanKind;
}

function checksOf(student: Student, db: DB): Attempt[] {
  return db.attempts
    .filter((attempt) => attempt.studentId === student.id && attempt.source !== "practice" && !attempt.unclear)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at));
}

function latest(student: Student, db: DB): Attempt | undefined {
  const checks = checksOf(student, db);
  return checks[checks.length - 1];
}

export function termGrowth(student: Student, attempts: Attempt[]): number | null {
  const checks = attempts
    .filter((attempt) => attempt.studentId === student.id && attempt.source !== "practice" && !attempt.unclear)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at));
  if (checks.length < 2) return null;
  return checks[checks.length - 1].wcpm - checks[0].wcpm;
}

export function classMedianGrowth(db: DB): number {
  const gains = db.students.map((student) => termGrowth(student, db.attempts)).filter((n): n is number => n != null).sort((a, b) => a - b);
  if (!gains.length) return 0;
  return gains[Math.floor(gains.length / 2)];
}

function mastered(db: DB, id: string): number {
  return (db.cards ?? []).filter((card) => card.studentId === id && card.box >= 5).length;
}

function weakestPrep(db: DB, id: string): { ok: boolean } {
  const logs = (db.prepLog ?? []).filter((row) => row.studentId === id);
  if (!logs.length) return { ok: false };
  const skills = [...new Set(logs.map((row) => row.skill))];
  let worst = 1;
  for (const skill of skills) {
    const rows = logs.filter((row) => row.skill === skill);
    const acc = rows.filter((row) => row.correct).length / rows.length;
    if (acc < worst) worst = acc;
  }
  return { ok: worst >= 0.7 };
}

function meetsGrade(student: Student, db: DB): boolean {
  const last = latest(student, db);
  if (!last) return false;
  const grade = db.passages.find((passage) => passage.id === last.passageId)?.grade ?? db.meta?.grade ?? 1;
  const target = gradeTarget(grade, student.lang);
  return last.wcpm >= target.wcpm && last.accuracy >= target.accuracy && (last.comprehension ?? 0) >= target.comprehension;
}

/** Teacher-only. Children who already meet the grade targets. */
export function stretchStudents(db: DB): Student[] {
  return db.students.filter((student) => meetsGrade(student, db));
}

/** Three sessions of about 10 minutes, weakest dimension first. Deterministic. */
export function weeklyPlan(student: Student, db: DB): SessionPlan[] {
  const last = latest(student, db);
  const grade = db.passages.find((passage) => passage.id === last?.passageId)?.grade ?? db.meta?.grade ?? 1;
  const target = gradeTarget(grade, student.lang);
  const wcpm = !!last && last.wcpm >= target.wcpm && last.accuracy >= target.accuracy;
  const comprehension = (last?.comprehension ?? 0) >= 0.8;
  const expression = !!last?.prosody && mfsTotal(last.prosody) >= 12;
  const words = mastered(db, student.id) >= 200;
  const prep = weakestPrep(db, student.id).ok;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const spoke = (db.speakLog ?? []).some((row) => row.studentId === student.id && +new Date(row.at) >= weekAgo);
  const dims: { kind: PlanKind; w: number }[] = [
    { kind: "reading", w: !wcpm || !comprehension ? 3 : 0 },
    { kind: "echo", w: expression ? 0 : 2 },
    { kind: "vocab", w: words ? 0 : 2 },
    { kind: "prep", w: prep ? 0 : 1 },
    { kind: "speak", w: spoke ? 0 : 2 },
  ];
  const ranked = [...dims].sort((a, b) => b.w - a.w || a.kind.localeCompare(b.kind));
  return [0, 1, 2].map((index) => ({ minutes: 10, kind: ranked[index].kind }));
}
