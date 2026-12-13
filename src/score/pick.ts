import type { Attempt, DB, Student, Visit } from "../types";
import { dayKey } from "./habit";
import { earlyWarnings } from "./warning";

const clear = (a: Attempt) => !a.unclear && a.source !== "practice";

export function onDay(at: string, day: string): boolean {
  return dayKey(new Date(at)) === day;
}

/** Previous Mon–Fri. Saturday and Sunday count Friday. */
export function lastSchoolDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const back = date.getDay() === 0 ? 2 : date.getDay() === 1 ? 3 : 1;
  date.setDate(date.getDate() - back);
  return dayKey(date);
}

function absentOn(absences: Visit[], id: string, day: string) {
  return absences.some((v) => v.studentId === id && onDay(v.at, day));
}

export function checkedToday(db: DB, id: string, day: string): boolean {
  return db.attempts.some((a) => a.studentId === id && clear(a) && onDay(a.at, day));
}

/** Ranking ignores checks on `day`, so a finished child stays. Only an absence pulls a replacement. */
export function pickToday(db: DB, day: string, size = 5): Student[] {
  const prior = db.attempts.filter((a) => dayKey(new Date(a.at)) < day);
  const warned = new Set(earlyWarnings(db.students, prior).map((w) => w.student.id));
  const prev = lastSchoolDay(day);
  const rows = db.students.map((student, roll) => ({ student, roll })).filter(({ student }) => !absentOn(db.absences, student.id, day));
  const bucket = (id: string): [number, number] => {
    const mine = prior.filter((a) => a.studentId === id && clear(a));
    if (!mine.length) return [0, 0];
    if (warned.has(id)) return [1, 0];
    if (absentOn(db.absences, id, prev)) return [2, 0];
    return [3, Math.max(...mine.map((a) => +new Date(a.at)))];
  };
  rows.sort((a, b) => {
    const [ba, ta] = bucket(a.student.id);
    const [bb, tb] = bucket(b.student.id);
    if (ba !== bb) return ba - bb;
    if (ba === 3 && ta !== tb) return ta - tb;
    return a.roll - b.roll;
  });
  return rows.slice(0, size).map((r) => r.student);
}

export function dayHash(students: Student[], i: number): string {
  const s = students[i];
  return s ? `#/test?day=1&i=${i}&student=${s.id}` : "#/class";
}
