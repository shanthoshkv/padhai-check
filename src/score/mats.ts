import type { DB, Student } from "../types";
import { groupByNeed, pairReaders, PLAN, type Group } from "./groups";
import { dayKey } from "./habit";

export interface Mat extends Group {
  animal: "Parrots" | "Tigers" | "Elephants";
  leader: Student | undefined;
}

const ANIMALS = ["Parrots", "Tigers", "Elephants"] as const;

function weekIndex(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor((+new Date(y, m - 1, d) - +new Date(y, 0, 1)) / 604800000);
}

export function matsFor(db: DB, day = dayKey()): Mat[] {
  const latest = (id: string) =>
    db.attempts.filter((a) => a.studentId === id && !a.unclear && a.source !== "practice").sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
  const rows = db.students.map((student) => {
    const a = latest(student.id);
    return { student, diagnosis: a?.diagnosis ?? null, wcpm: a ? a.wcpm : null };
  });
  let groups = groupByNeed(rows).map((g) => ({ ...g, students: [...g.students] }));
  if (groups.length > 3) {
    const [small, next] = [...groups].sort((a, b) => a.students.length - b.students.length);
    groups = groups.filter((g) => g.diagnosis !== small.diagnosis && g.diagnosis !== next.diagnosis).concat({ ...next, students: [...next.students, ...small.students] });
  }
  const none = rows.filter((r) => !r.diagnosis).map((r) => r.student);
  if (!groups.length && none.length) groups = [{ diagnosis: "decoding", students: [], sound: null, plan: PLAN.decoding }];
  if (groups.length && none.length) {
    const target = [...groups].sort((a, b) => a.students.length - b.students.length)[0];
    target.students = [...target.students, ...none];
  }
  const pairs = pairReaders(rows);
  const rot = weekIndex(day) % 3;
  return groups.slice(0, 3).map((g, i) => ({
    ...g,
    animal: ANIMALS[(i + rot) % 3],
    leader: g.students.find((s) => pairs.some((p) => p.strong.id === s.id)) ?? g.students[0],
  }));
}
