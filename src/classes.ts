import { classDB } from "./seed";
import { SYNTH_SPECS, type ClassSpec } from "./synth";
import type { Attempt, DB } from "./types";

// ponytail: one class is "active" in the store; others are generated on demand and only
// saved to localStorage once the teacher changes them.

const SCHOOL = "GHPS Hebbal";
const extra = (className: string, teacher: string, grade: number, q: number): ClassSpec => ({
  key: `x-${className}`, schoolIdx: 0, school: SCHOOL, className, teacher, grade, q, n: 32, today: 21,
});

export const CLASSES: ClassSpec[] = [
  ...SYNTH_SPECS.filter((s) => s.schoolIdx === 0),
  extra("1A", "Smt. Kavya", 1, 1.0),
  extra("2B", "Sri Manoj", 2, 0.92),
  extra("3A", "Smt. Divya", 3, 0.88),
  extra("4B", "Sri Harsha", 4, 1.08),
  extra("5A", "Smt. Nirmala", 5, 1.02),
].sort((a, b) => a.className.localeCompare(b.className));

const KEEP = ["students", "attempts", "notes", "visits", "absences", "practices", "cards", "meta"] as const;
const slot = (name: string) => `padhai-class-${name}`;

/** Monthly points between the sparse demo checks, so every graph shows a trend. Safe to run twice. */
export function densify(db: DB): DB {
  if (db.attempts.some((a) => a.id.endsWith("-m1"))) return db;
  const extraChecks: Attempt[] = [];
  for (const s of db.students) {
    const list = db.attempts.filter((a) => a.studentId === s.id && a.source !== "practice" && !a.unclear).sort((a, b) => +new Date(a.at) - +new Date(b.at));
    for (let i = 1; i < list.length; i++) {
      const from = list[i - 1];
      const to = list[i];
      const span = +new Date(to.at) - +new Date(from.at);
      const steps = Math.floor(span / (30 * 864e5));
      for (let k = 1; k < steps; k++) {
        const f = k / steps;
        const wobble = ((s.id.length + k * 7 + i * 3) % 5) - 2;
        extraChecks.push({
          ...from,
          id: `${from.id}-m${k}`,
          at: new Date(+new Date(from.at) + span * f).toISOString(),
          wcpm: Math.max(1, Math.round(from.wcpm + (to.wcpm - from.wcpm) * f + wobble)),
          accuracy: from.accuracy + (to.accuracy - from.accuracy) * f,
          words: [],
          alignment: [],
          audioId: undefined,
        });
      }
    }
  }
  return { ...db, attempts: [...db.attempts, ...extraChecks] };
}

/** Full demo data for one class. Repeated first names get an initial. */
export function buildClass(spec: ClassSpec, passages: DB["passages"]): DB {
  const db = classDB(spec, Date.now(), passages);
  const seen = new Map<string, number>();
  const students = db.students.map((s) => {
    const n = seen.get(s.name) ?? 0;
    seen.set(s.name, n + 1);
    if (!n) return s;
    const name = `${s.name} ${"KSMRNPGB"[(n - 1) % 8]}`;
    return { ...s, name, aliases: [name, ...s.aliases] };
  });
  return densify({ ...db, students });
}

const changed = (db: DB) => db.attempts.some((a) => /^(man|att|live)-/.test(a.id)) || db.notes.some((n) => n.id.startsWith("note-"));

export function switchClass(db: DB, name: string): DB {
  const spec = CLASSES.find((c) => c.className === name);
  if (!spec || db.meta?.className === name) return db;
  let next: Partial<DB> | null = null;
  try {
    if (db.meta?.className && changed(db)) localStorage.setItem(slot(db.meta.className), JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, db[k]]))));
    next = JSON.parse(localStorage.getItem(slot(name)) ?? "null") as Partial<DB> | null;
  } catch {
    /* storage full or blocked: rebuild the class from demo data */
  }
  if (!next) {
    const fresh = buildClass(spec, db.passages);
    next = { ...Object.fromEntries(KEEP.map((k) => [k, fresh[k]])), meta: { ...db.meta, ...fresh.meta! } } as Partial<DB>;
  }
  return { ...db, ...next };
}
