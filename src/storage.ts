import type { AlignedToken, Attempt, ClassMeta, DB, Passage, PracticeRecord, Student, VariantPair, Visit, VoiceNote } from "./types";
import { romanize } from "./score/commands";

export const STORAGE_KEY = "padhai-check-v1";

const KEEP_FULL = 3;
const r2 = (n: number | undefined) => (n == null ? n : Math.round(n * 100) / 100);

function slim(t: AlignedToken): AlignedToken {
  const o = { ...t, start: r2(t.start), end: r2(t.end) };
  if (!o.pitchRise) delete o.pitchRise;
  if (!o.hesitationBefore) delete o.hesitationBefore;
  if (o.status === "correct" && o.heard === o.word) delete o.heard;
  if (o.start == null) delete o.start;
  if (o.end == null) delete o.end;
  return o;
}

/** Older attempts per student drop the raw STT `words` (nothing reads it after scoring) and round alignment times. Summary fields, alignment statuses and teacher labels stay. */
export function compactDB(db: DB): DB {
  const keep = new Set<string>();
  const byStudent = new Map<string, Attempt[]>();
  for (const a of db.attempts) byStudent.set(a.studentId, [...(byStudent.get(a.studentId) ?? []), a]);
  for (const list of byStudent.values()) {
    list.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, KEEP_FULL).forEach((a) => keep.add(a.id));
  }
  return {
    ...db,
    attempts: db.attempts.map((a) =>
      keep.has(a.id) || a.words.length === 0
        ? a
        : { ...a, words: [], alignment: a.alignment.map(slim) },
    ),
  };
}

const EMPTY: DB = { version: 1, demoMode: true, students: [], passages: [], attempts: [], notes: [], variants: [], visits: [], absences: [], practices: [] };

/** Demo class built after first paint. loadDB returns it until localStorage has the save. */
let held: DB | null = null;
export function holdSeed(db: DB) {
  held = db;
}

function englishName(student: Student): Student {
  const pretty = (student.aliases ?? []).find((alias) => /^[A-Za-z][A-Za-z .'-]*$/.test(alias) && alias !== alias.toLowerCase());
  if (!pretty || pretty === student.name) return student;
  return { ...student, name: pretty };
}

export function loadDB(): DB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed?.version === 1 && Array.isArray(parsed.students) && parsed.students.length > 0) {
        return compactDB({
          ...parsed,
          students: parsed.students.map(englishName),
          notes: parsed.notes ?? [],
          variants: parsed.variants ?? [],
          visits: parsed.visits ?? [],
          absences: parsed.absences ?? [],
          practices: parsed.practices ?? [],
          cards: parsed.cards ?? [],
          prepLog: parsed.prepLog ?? [],
          speakLog: parsed.speakLog ?? [],
          speakConsent: parsed.speakConsent,
          speakStreak: parsed.speakStreak,
          meta: validMeta(parsed.meta) ?? parsed.meta,
        });
      }
    }
  } catch {
    /* replace a broken save with a fresh class */
  }
  // The demo class is built in store.tsx (separate chunk) and held here so Mela's poll sees it before the save.
  return held ?? EMPTY;
}

export function saveDB(db: DB): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compactDB(db)));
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
      cards: db.cards ?? [],
      prepLog: db.prepLog ?? [],
      speakLog: db.speakLog ?? [],
      speakConsent: db.speakConsent,
      speakStreak: db.speakStreak,
    },
    null,
    2,
  );
}

const READ_LANGS = ["kn", "hi", "en", "ta", "te", "mr"] as const;

function validMeta(m: unknown): ClassMeta | undefined {
  const x = m as Partial<ClassMeta> | null;
  if (!x || typeof x.school !== "string" || typeof x.className !== "string" || typeof x.teacher !== "string") return undefined;
  const grade = Number(x.grade);
  const readLang = READ_LANGS.includes(x.readLang as (typeof READ_LANGS)[number]) ? x.readLang : undefined;
  const medium = READ_LANGS.includes(x.medium as (typeof READ_LANGS)[number]) ? x.medium : undefined;
  const homeLang = READ_LANGS.includes(x.homeLang as (typeof READ_LANGS)[number]) ? x.homeLang : undefined;
  const grade2 = Number(x.grade2);
  return {
    school: x.school.slice(0, 80),
    className: x.className.slice(0, 20),
    teacher: x.teacher.slice(0, 80),
    grade: grade >= 1 && grade <= 10 ? grade : 3,
    ...(typeof x.udise === "string" ? { udise: x.udise.replace(/\D/g, "").slice(0, 11) } : {}),
    ...(readLang ? { readLang } : {}),
    ...(typeof x.state === "string" && x.state ? { state: x.state.slice(0, 2).toUpperCase() } : {}),
    ...(typeof x.year === "string" && x.year ? { year: x.year.slice(0, 9) } : {}),
    ...(medium ? { medium } : {}),
    ...(homeLang ? { homeLang } : {}),
    ...(grade2 >= 1 && grade2 <= 10 ? { grade2 } : {}),
    ...(typeof x.schoolCode === "string" && x.schoolCode ? { schoolCode: x.schoolCode.replace(/\D/g, "").slice(0, 6) } : {}),
    ...(x.locked ? { locked: true } : {}),
    ...(typeof x.consentAt === "string" && x.consentAt ? { consentAt: x.consentAt.slice(0, 40) } : {}),
  };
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
