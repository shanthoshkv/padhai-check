import { buildSeed } from "./seed";
import type { Attempt, ClassMeta, DB, Passage, PracticeRecord, Student, VariantPair, Visit, VoiceNote } from "./types";
import { romanize } from "./score/commands";

export const STORAGE_KEY = "padhai-check-v1";

export function loadDB(): DB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed?.version === 1 && Array.isArray(parsed.students) && parsed.students.length > 0) {
        return {
          ...parsed,
          notes: parsed.notes ?? [],
          variants: parsed.variants ?? [],
          visits: parsed.visits ?? [],
          absences: parsed.absences ?? [],
          practices: parsed.practices ?? [],
        };
      }
    }
  } catch {
    /* replace a broken save with a fresh class */
  }
  const db = buildSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

export function saveDB(db: DB): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

export function latestAttempt(db: DB, studentId: string): Attempt | undefined {
  return db.attempts
    .filter((attempt) => attempt.studentId === studentId)
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
}

export function latestCheck(db: DB, studentId: string): Attempt | undefined {
  return db.attempts
    .filter((attempt) => attempt.studentId === studentId && attempt.source !== "practice")
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
}

export function addAttempt(db: DB, attempt: Attempt): DB {
  return { ...db, attempts: [...db.attempts, attempt] };
}

export function replaceAttempt(db: DB, attempt: Attempt): DB {
  return { ...db, attempts: db.attempts.map((item) => (item.id === attempt.id ? attempt : item)) };
}

export function addNote(db: DB, note: VoiceNote): DB {
  const students = db.students.map((student) => {
    if (student.id !== note.studentId) return student;
    const problemSounds = [...new Set([...student.problemSounds, ...note.sounds])];
    return { ...student, problemSounds };
  });
  return { ...db, notes: [...db.notes, note], students };
}

export function addVariant(db: DB, pair: VariantPair): DB {
  if (!pair.from || !pair.to) return db;
  const exists = db.variants.some((item) => item.from === pair.from && item.to === pair.to);
  if (exists) return db;
  return { ...db, variants: [...db.variants, pair] };
}

export function addPassage(db: DB, passage: Passage): DB {
  return { ...db, passages: [...db.passages, passage] };
}

export function addStudent(db: DB, name: string, lang: Student["lang"]): DB {
  const trimmed = name.trim();
  if (!trimmed) return db;
  if (db.students.some((student) => student.name === trimmed)) return db;
  const roman = romanize(trimmed).replace(/\s+/g, "-") || "child";
  const student: Student = {
    id: `${roman}-${Date.now().toString(36)}`,
    name: trimmed,
    aliases: [...new Set([trimmed, romanize(trimmed)].filter(Boolean))],
    lang,
    problemSounds: [],
  };
  return { ...db, students: [...db.students, student] };
}

export function addVisit(db: DB, studentId: string, at = new Date().toISOString()): DB {
  const visit: Visit = { id: `visit-${studentId}-${Date.now()}`, studentId, at };
  return { ...db, visits: [...db.visits, visit] };
}

export function addAbsence(db: DB, studentId: string, at = new Date().toISOString()): DB {
  const absence: Visit = { id: `absent-${studentId}-${Date.now()}`, studentId, at };
  return { ...db, absences: [...db.absences, absence] };
}

export function addPractice(db: DB, record: PracticeRecord): DB {
  return { ...db, practices: [...db.practices, record] };
}

export function exportClass(db: DB): string {
  return JSON.stringify(
    {
      version: db.version,
      demoMode: db.demoMode,
      students: db.students,
      passages: db.passages,
      attempts: db.attempts,
      notes: db.notes,
      variants: db.variants,
      visits: db.visits,
      absences: db.absences,
      practices: db.practices,
      meta: db.meta,
    },
    null,
    2,
  );
}

function validMeta(m: unknown): ClassMeta | undefined {
  const x = m as Partial<ClassMeta> | null;
  if (!x || typeof x.school !== "string" || typeof x.className !== "string" || typeof x.teacher !== "string") return undefined;
  const grade = Number(x.grade);
  return { school: x.school.slice(0, 80), className: x.className.slice(0, 20), teacher: x.teacher.slice(0, 80), grade: grade >= 1 && grade <= 8 ? grade : 3 };
}

export function importClass(raw: string): DB | null {
  try {
    const parsed = JSON.parse(raw) as DB;
    if (parsed?.version !== 1 || !Array.isArray(parsed.students) || parsed.students.length === 0) return null;
    if (!Array.isArray(parsed.attempts) || !Array.isArray(parsed.passages)) return null;
    return {
      ...parsed,
      notes: parsed.notes ?? [],
      variants: parsed.variants ?? [],
      visits: parsed.visits ?? [],
      absences: parsed.absences ?? [],
      practices: parsed.practices ?? [],
      demoMode: parsed.demoMode !== false,
      meta: validMeta(parsed.meta),
    };
  } catch {
    return null;
  }
}
