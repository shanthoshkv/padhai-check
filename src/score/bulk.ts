import type { Student } from "../types";

/** Index of the next child after `from` who is not absent, or -1 when the class is done. */
export function bulkNext(students: Student[], absent: Set<string>, from: number): number {
  for (let i = from + 1; i < students.length; i++) if (!absent.has(students[i].id)) return i;
  return -1;
}

export function bulkFirst(students: Student[], absent: Set<string>): number {
  return absent.has(students[0]?.id ?? "") ? bulkNext(students, absent, 0) : students.length ? 0 : -1;
}

/** done = present children before index i; total = all present children. */
export function bulkProgress(students: Student[], absent: Set<string>, i: number) {
  const present = students.filter((s) => !absent.has(s.id));
  return { done: students.slice(0, Math.max(0, i)).filter((s) => !absent.has(s.id)).length, total: present.length };
}

export const bulkHash = (students: Student[], i: number) => `#/test?bulk=1&i=${i}&student=${students[i].id}`;
