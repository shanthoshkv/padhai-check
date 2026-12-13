// One deterministic SYNTHETIC dataset: Karnataka > Bengaluru Urban > Yelahanka block > 6 schools > 3 classes > ~30 children.
// Every screen (class, school, district, map) reads from this; nothing here is real data.
import { tokenizePassage } from "./score/align";
import { effective, recount } from "./score/benchmark";
import { scoreReading, toAttempt } from "./score/diagnose";
import type { Attempt, Lang, Level, Passage, PassageToken, Student, VoiceNote, Word } from "./types";

export const SYNTH_SEED = 20260;
export const SYNTH_LABEL = "Synthetic demo data — not real children";

export function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
};
/** Independent stream per purpose, so adding a draw in one place never shifts another. */
export const rngFor = (key: string) => mulberry32((SYNTH_SEED ^ hash(key)) >>> 0);
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---- hierarchy ----

export const SYNTH_BLOCK = { state: "Karnataka", district: "Bengaluru Urban", block: "Yelahanka" };

export interface ClassSpec {
  key: string;
  schoolIdx: number;
  school: string;
  className: string;
  teacher: string;
  grade: number;
  q: number;
  n: number;
  /** children checked this morning */
  today: number;
  /** the app's own class: scripted heroes */
  hero?: boolean;
  /** implausible jump planted for the anomaly demo */
  plant?: boolean;
}

const SCHOOLS: { name: string; q: number; classes: [string, string, number][] }[] = [
  { name: "GHPS Hebbal", q: 1.05, classes: [["2A", "Smt. Rekha", 2], ["3B", "Smt. Lakshmi", 3], ["4A", "Sri Mahesh", 4]] },
  { name: "GLPS Yelahanka", q: 0.9, classes: [["2A", "Smt. Geetha", 2], ["3A", "Sri Prakash", 3], ["4A", "Smt. Savitha", 4]] },
  { name: "GHPS Jakkur", q: 1.12, classes: [["2A", "Smt. Fatima", 2], ["3A", "Sri Naveen", 3], ["4A", "Smt. Anitha", 4]] },
  { name: "GLPS Kogilu", q: 0.78, classes: [["2A", "Sri Ramesh", 2], ["3A", "Smt. Radha", 3], ["4A", "Sri Basavaraj", 4]] },
  { name: "GHPS Attur", q: 0.97, classes: [["2A", "Smt. Vani", 2], ["3A", "Sri Krishna", 3], ["4A", "Smt. Shobha", 4]] },
  { name: "GHPS Vidyaranyapura", q: 1.0, classes: [["2A", "Sri Mohan", 2], ["3A", "Smt. Usha", 3], ["4A", "Sri Dinesh", 4]] },
];
const PLANT = "3-3A"; // GLPS Kogilu 3A
const STALE = "3-4A"; // GLPS Kogilu 4A: no check this month

export const SYNTH_SPECS: ClassSpec[] = SCHOOLS.flatMap((s, schoolIdx) =>
  s.classes.map(([className, teacher, grade]): ClassSpec => {
    const key = `${schoolIdx}-${className}`;
    const r = rngFor(`spec:${key}`);
    const hero = key === "0-3B";
    const n = hero ? 30 : 28 + Math.floor(r() * 5);
    const today = hero ? 19 : key === STALE ? 0 : key === PLANT ? n : Math.floor(n * (0.4 + 0.5 * r()));
    return { key, schoolIdx, school: s.name, className, teacher, grade, q: s.q, n, today, hero: hero || undefined, plant: key === PLANT || undefined };
  }),
);
export const APP_SPEC = SYNTH_SPECS.find((s) => s.hero)!;
export const schoolSpecs = (schoolIdx: number) => SYNTH_SPECS.filter((s) => s.schoolIdx === schoolIdx);
export const SYNTH_SCHOOL_NAMES = SCHOOLS.map((s) => s.name);

// ---- children ----

type N = [string, string];
const KN: N[] = [["ರವಿ", "Ravi"], ["ಮೀರಾ", "Meera"], ["ಫಾತಿಮಾ", "Fatima"], ["ಕಿರಣ್", "Kiran"], ["ಲಕ್ಷ್ಮಿ", "Lakshmi"], ["ಸ್ನೇಹ", "Sneha"], ["ಅನನ್ಯ", "Ananya"], ["ಮಂಜು", "Manju"], ["ಚೈತ್ರಾ", "Chaitra"], ["ಪ್ರಿಯಾ", "Priya"], ["ಸುಮಾ", "Suma"], ["ಅಭಿ", "Abhi"], ["ದೀಪಾ", "Deepa"], ["ನವೀನ್", "Naveen"], ["ಸಂದೀಪ್", "Sandeep"], ["ಪೂಜಾ", "Pooja"], ["ಕವಿತಾ", "Kavitha"], ["ಹರೀಶ್", "Harish"], ["ವಿನಯ್", "Vinay"], ["ರಾಧಾ", "Radha"], ["ಸೌಮ್ಯ", "Soumya"]];
const HI: N[] = [["आयशा", "Aisha"], ["इमरान", "Imran"], ["रोहन", "Rohan"], ["सीमा", "Seema"], ["अमन", "Aman"], ["नेहा", "Neha"], ["कबीर", "Kabir"]];
const EN: N[] = [["Arjun", "Arjun"], ["Dev", "Dev"]];
const PROBLEM: Record<string, string[]> = {
  ravi: ["ba/da", "ಕ್ಷ"], fatima: ["ಕ್ಷ"], sneha: ["ಶ/ಷ"], chaitra: ["ಶ/ಷ"], suma: ["ಶ/ಷ"], pooja: ["ಶ/ಷ"], radha: ["ಶ/ಷ"],
};
const mk = (lang: Lang, [script, roman]: N, id = roman.toLowerCase()): Student => ({
  id,
  name: roman,
  aliases: [...new Set([roman, script, roman.toLowerCase()])],
  lang,
  problemSounds: PROBLEM[id] ?? [],
});

export function genStudents(spec: ClassSpec): Student[] {
  if (spec.hero) return [...KN.map((n) => mk("kn", n)), ...HI.map((n) => mk("hi", n)), ...EN.map((n) => mk("en", n))];
  const r = rngFor(`kids:${spec.key}`);
  return Array.from({ length: spec.n }, (_, i) => {
    const lang: Lang = r() < 0.08 ? "hi" : r() < 0.03 ? "en" : "kn";
    const pool = lang === "kn" ? KN : lang === "hi" ? HI : EN;
    return mk(lang, pool[Math.floor(r() * pool.length)], `${spec.key.toLowerCase()}-${i + 1}`);
  });
}

// ---- reading generator (timed words, then the real scorer) ----

const LEVEL_BY: [number, Level][] = [[10, "letters"], [26, "words"], [44, "sentences"], [60, "paragraph"]];
const levelFor = (wcpm: number): Level => LEVEL_BY.find(([max]) => wcpm < max)?.[1] ?? "story";
/** Kannada ಶ read as ಷ plus a vowel slip, so the aligner really sees a substitution. */
export const shaFix = (w: string) => w.replace(/ಶ/g, "ಷ").replace(/[ೆಿೀ](?=[^ೆಿೀ]*$)/u, "ು");

interface ReadOpts {
  wcpm: number;
  acc: number;
  seed: string;
  forced?: (word: string, i: number) => boolean | undefined;
  repeatAt?: number;
  pauseAt?: number;
  sha?: boolean;
}

function readWords(tokens: PassageToken[], o: ReadOpts, step: number): Word[] {
  const r = rngFor(o.seed);
  const out: Word[] = [];
  let t = 0.4;
  const put = (text: string, d: number, rise = false) => out.push({ text, start: t, end: t + d, confidence: 0.9 + 0.08 * r(), pitchRise: rise });
  for (let i = 0; i < tokens.length && t <= 58; i++) {
    const tok = tokens[i];
    const jit = 0.8 + 0.4 * r();
    const err = o.forced?.(tok.word, i) ?? r() > o.acc;
    const d = step * 0.55 * jit;
    if (err && r() < 0.3) t += step * 0.3 * jit; // skipped
    else {
      put(err ? (o.sha && /ಶ/.test(tok.word) ? shaFix(tok.word) : "ba") : tok.word, d, tok.punct === "?");
      t += d;
      if (!err && o.repeatAt === i) {
        t += 0.25;
        put(tok.word, d);
        t += d;
      }
    }
    t += step * 0.45 * jit + (tok.punct === "," ? 0.2 * step : tok.punct ? 0.5 * step : 0);
    if (o.pauseAt === i) t += 2.2;
  }
  return out;
}

function reading(passage: Passage, o: ReadOpts, calibrate: boolean) {
  const tokens = tokenizePassage(passage.text);
  const r = rngFor(`ans:${o.seed}`);
  const answers = (passage.questions ?? []).map((q) => (r() < 0.78 ? q.keywords[0] : "hmm"));
  let step = clamp((0.93 * 60 * o.acc) / o.wcpm, 0.3, 15); // 0.93: punctuation pauses slow a real read
  let words = readWords(tokens, o, step);
  let score = scoreReading({ passage, words, answers });
  for (let k = 0; calibrate && k < 2 && !score.unclear && score.wcpm > 0; k++) {
    step *= score.wcpm / o.wcpm;
    words = readWords(tokens, o, step);
    score = scoreReading({ passage, words, answers });
  }
  return { words, score };
}

// ---- rounds ----

const DAY = 86400000;
export interface RoundDates { jun: number; oct: number; feb: number; mid: number; today: number }
/** Jun, Oct, Feb of the latest finished academic year, plus a mid-term check and this morning. All in the past. */
export function roundDates(now: number): RoundDates {
  const d = new Date(now);
  let y = d.getFullYear();
  if (+new Date(y, 1, 15, 9) > now - 7 * DAY) y--;
  return {
    jun: +new Date(y - 1, 5, 16, 9),
    oct: +new Date(y - 1, 9, 15, 9),
    feb: +new Date(y, 1, 15, 9),
    mid: +new Date(now - 21 * DAY).setHours(9, 0, 0, 0),
    // before 9am, "this morning" is yesterday's, so a day's checks never straddle midnight
    today: +new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 9 ? 1 : 0), 9),
  };
}

const HERO: Record<string, number[]> = { ananya: [18, 38, 55, 62], manju: [30, 29, 31, 30], imran: [24, 27], sneha: [22, 28, 33, 36] };
const BASE: Record<number, number> = { 1: 18, 2: 27, 3: 33, 4: 38, 5: 46 };
export const SYNTH_HEROES = { star: "ananya", plateau: "manju", absent: "imran", soundStuck: "sneha" };
export const demoAudioId = (file: string) => `demo:${file}`;
export const HERO_AUDIO = { starDay1: "ananya-day1.mp3", starToday: "ananya-today.mp3", plateauToday: "manju-today.mp3" };
/** Set to false if the mp3s are not shipped. */
export const HAS_AUDIO = true;

export interface ClassData { students: Student[]; attempts: Attempt[]; notes: VoiceNote[] }

export function genClass(passages: Passage[], spec: ClassSpec, now: number): ClassData {
  const students = genStudents(spec);
  const dates = roundDates(now);
  const rr = rngFor(`class:${spec.key}`);
  const find = (lang: Lang, level: Level) => passages.find((p) => p.lang === lang && p.level === level && !p.practice && !p.custom)!;
  const todayIds = new Set(
    students
      .filter((s) => s.id !== SYNTH_HEROES.absent)
      .map((s) => [s, rr()] as const)
      .sort((a, b) => (spec.hero && b[0].id in HERO ? 1 : 0) - (spec.hero && a[0].id in HERO ? 1 : 0) || a[1] - b[1])
      .slice(0, spec.today)
      .map(([s]) => s.id),
  );
  const attempts: Attempt[] = [];
  let todayPos = 0;
  students.forEach((student, si) => {
    const r = rngFor(`kid:${spec.key}:${student.id}`);
    const z = gauss(r);
    const hero = spec.hero ? HERO[student.id] : undefined;
    // ~4% pre-readers, ~10% struggling readers, the rest spread normally: gives a realistic ASER tail.
    const tier = r();
    const slow = tier < 0.04 ? 0.3 : tier < 0.14 ? 0.55 : 1;
    const s0 = tier < 0.04 ? 3 + 3 * r() : clamp(BASE[spec.grade] * spec.q * (1 + 0.35 * z) * (slow < 1 ? 0.5 : 1), 4, 95);
    const oct = s0 + slow * 4 * (2 + 2 * r()) + 3 * gauss(r);
    const feb = oct + slow * 4 * (2 + 2 * r()) + 3 * gauss(r);
    const curve = hero ?? [s0, oct, feb, feb + 1.5 + 2 * gauss(r)];
    const plan: { id: string; at: number; wcpm: number }[] = [];
    const jitter = si * 4 * 60000;
    (["jun", "oct", "feb"] as const).forEach((k, i) => {
      if (curve[i] === undefined) return; // absent hero
      if (k !== "feb" && !hero && r() > 0.94) return;
      plan.push({ id: k, at: dates[k] + jitter, wcpm: curve[i] });
    });
    if (spec.plant) plan.push({ id: "mid", at: dates.mid + jitter, wcpm: feb + 1 });
    if (todayIds.has(student.id)) {
      const at = Math.min(dates.today + todayPos * 5 * 60000 + Math.floor(r() * 120000), now - (todayPos + 1) * 30000);
      plan.push({ id: "today", at, wcpm: spec.plant ? feb + 32 + gauss(r) : curve[3] ?? curve[curve.length - 1] + 1.5 });
      todayPos++;
    }
    plan.forEach((p, ri) => {
      const level: Level = student.id === "ananya" ? "paragraph" : student.id === "sneha" ? "paragraph" : levelFor(p.wcpm);
      const passage = find(student.lang, level);
      const lowAbility = !hero && tier < 0.04 && ri === 0;
      const acc = lowAbility ? 0.5 : clamp(0.91 + 0.04 * z + 0.01 * ri + 0.02 * gauss(r), 0.6, 0.99);
      const seed = `${spec.key}:${student.id}:${p.id}`;
      const o: ReadOpts = { wcpm: p.wcpm, acc, seed };
      if (spec.hero && student.id === "ananya") {
        o.acc = 0.97;
        o.forced = p.id === "jun" ? (_w, i) => i === 6 : () => false;
        if (p.id === "jun") (o.repeatAt = 3), (o.pauseAt = 8);
      }
      if (spec.hero && student.id === "sneha") (o.sha = true), (o.acc = 0.93), (o.forced = (w) => (/ಶ/.test(w) ? true : undefined));
      const { words, score } = reading(passage, o, !!hero);
      const audio = spec.hero && HAS_AUDIO
        ? student.id === "ananya" && p.id === "jun" ? HERO_AUDIO.starDay1
          : student.id === "ananya" && p.id === "today" ? HERO_AUDIO.starToday
          : student.id === "manju" && p.id === "today" ? HERO_AUDIO.plateauToday
          : undefined
        : undefined;
      let a = toAttempt(score, {
        id: `att-${student.id}-${p.id}`, studentId: student.id, passageId: passage.id, at: new Date(p.at).toISOString(), words,
        audioId: audio ? demoAudioId(audio) : undefined,
      });
      // ~8% of read tokens corrected by the teacher on reviewed checks (kn/hi), so Benchmark and coaching have data.
      if (!hero && !a.unclear && student.lang !== "en" && r() < 0.7) {
        const alignment = a.alignment.map((t) => {
          if (t.status === "unread" || r() > 0.08) return t;
          const wrong = t.status !== "correct" && t.status !== "selfCorrected";
          return { ...t, teacherStatus: wrong ? ("correct" as const) : r() < 0.7 ? ("substituted" as const) : ("skipped" as const) };
        });
        a = { ...a, alignment, reviewed: true, ...recount(alignment, a.spanSec, effective) };
      }
      attempts.push(a);
    });
  });
  const notes: VoiceNote[] = [];
  if (spec.hero) {
    const at = (m: number) => new Date(dates.today + m * 60000).toISOString();
    const add = (studentId: string, text: string, sounds: string[], m: number) => notes.push({ id: `note-${studentId}-${m}`, studentId, text, sounds, at: at(m) });
    add("ananya", "Ananya read the whole paragraph without stopping today. Huge jump since June.", [], 130);
    add("sneha", "Sneha confuses ಶ/ಷ in words like ಶಾಲೆ and ಶಿಕ್ಷಕಿ. Practise in pairs.", ["ಶ/ಷ"], 135);
    add("manju", "Manju is shy and reading speed has not moved since June. Try pair reading.", [], 140);
  }
  return { students, attempts: attempts.filter((a) => +new Date(a.at) <= now), notes };
}
