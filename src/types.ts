export type Lang = "kn" | "hi" | "en" | "ta" | "te" | "mr";
export type Level = "letters" | "words" | "sentences" | "paragraph" | "story";
export type Diagnosis = "decoding" | "speed" | "phrasing" | "comprehension";
export type ReadingStyle = "phrase" | "word" | "mixed";
export type TokenStatus = "correct" | "substituted" | "skipped" | "selfCorrected" | "unread";
export type Pitch = "rose" | "flat" | "none";

export interface Word {
  text: string;
  start: number;
  end: number;
  confidence: number;
  pitchRise?: boolean;
}

export interface PassageToken {
  word: string;
  punct: "" | "," | "." | "?" | "!";
}

export interface AlignedToken {
  word: string;
  punct: "" | "," | "." | "?" | "!";
  status: TokenStatus;
  heard?: string;
  falseStart?: string;
  start?: number;
  end?: number;
  pitchRise?: boolean;
  pauseHit?: boolean | null;
  hesitationBefore?: boolean;
  /** Teacher's correction of `status`; also the human label for the benchmark. */
  teacherStatus?: TokenStatus;
}

export interface Question {
  prompt: string;
  keywords: string[];
}

export type Genre = "narrative" | "expository" | "poem" | "dialogue";

export interface GlossaryEntry {
  word: string;
  meaning: string;
  meaningEn?: string;
}

export interface Passage {
  id: string;
  lang: Lang;
  level: Level;
  title: string;
  text: string;
  questions?: Question[];
  custom?: boolean;
  practice?: boolean;
  /** School grade 1–10. Grades 4+ stay on level "story" and vary by genre. */
  grade?: number;
  chapter?: string;
  sounds?: string[];
  genre?: Genre;
  glossary?: GlossaryEntry[];
  /** Who the passage is for. Missing means "child". */
  audience?: "child" | "teen" | "adult" | "college" | "pro";
  /** DIKSHA textbook content link for this chapter. */
  diksha?: string;
  /** Tamil, Telugu and Marathi text a native teacher still needs to check. */
  needsReview?: boolean;
}

export interface ClassMeta {
  school: string;
  className: string;
  grade: number;
  teacher: string;
  /** 11-digit UDISE+ school code. */
  udise?: string;
  /** Class reading language chosen at setup. */
  readLang?: Lang;
  /** State code, for example KA. */
  state?: string;
  /** Academic year, June to March, for example 2026-27. */
  year?: string;
  medium?: Lang;
  homeLang?: Lang;
  /** Second grade when the room is multi-grade. 0 means one grade. */
  grade2?: number;
  /** Last 6 digits of the UDISE code. The head teacher shares this. */
  schoolCode?: string;
  /** Shared phone is locked until a same-day guest PIN. */
  locked?: boolean;
  /** When the teacher agreed that audio stays on the phone. */
  consentAt?: string;
}

export interface Student {
  id: string;
  name: string;
  aliases: string[];
  lang: Lang;
  problemSounds: string[];
}

export interface Attempt {
  id: string;
  studentId: string;
  passageId: string;
  at: string;
  words: Word[];
  unclear: boolean;
  accuracy: number;
  correctWords: number;
  reached: number;
  wcpm: number;
  spanSec: number;
  hesitations: number;
  style: ReadingStyle;
  punctuation: { hit: number; total: number };
  pitch: Pitch;
  comprehension: number | null;
  diagnosis: Diagnosis | null;
  levelAssigned: Level;
  alignment: AlignedToken[];
  practiceWord: string;
  /** Teacher remark on a typed-in result. */
  note?: string;
  demo?: string;
  audioId?: string;
  source?: "check" | "practice";
  diagnosisLocked?: boolean;
  /** Teacher reviewed every word by ear; alignment teacherStatus values are labels. */
  reviewed?: boolean;
  /** One-listen pass. Does not mean every word was checked. */
  quickChecked?: boolean;
  /** Retell comprehension: fraction of key words covered (0-1). */
  retell?: number;
  /** Expression summary. The frame track is not stored. */
  prosody?: ProsodySummary;
}

/** Multidimensional Fluency Scale, 1–4 each (Rasinski). Teacher marks override the machine. */
export interface ProsodySummary {
  mfs: { expr: number; phrasing: number; smooth: number; pace: number };
  semitoneRange: number;
  qRise: number;
  volumeDb: number;
  trailsOff: boolean;
  teacher?: Partial<ProsodySummary["mfs"]>;
}

export interface SrsCard {
  id: string;
  studentId: string;
  word: string;
  lang: Lang;
  meaning: string;
  box: number;
  due: string;
  added: string;
}

export interface PrepLog {
  id: string;
  studentId: string;
  itemId: string;
  exam: string;
  skill: string;
  correct: boolean;
  ms: number;
  at: string;
}

export interface VoiceNote {
  id: string;
  studentId: string;
  text: string;
  sounds: string[];
  at: string;
}

export interface VariantPair {
  from: string;
  to: string;
}

export interface Visit {
  id: string;
  studentId: string;
  at: string;
}

export interface PracticeRecord {
  id: string;
  studentId: string;
  at: string;
  mode: Diagnosis;
  summary: string;
  wcpm?: number;
  correctWords?: number;
}

export interface DB {
  version: 1;
  demoMode: boolean;
  students: Student[];
  passages: Passage[];
  attempts: Attempt[];
  notes: VoiceNote[];
  variants: VariantPair[];
  visits: Visit[];
  absences: Visit[];
  practices: PracticeRecord[];
  meta?: ClassMeta;
  uiLang?: UiLang;
  cards?: SrsCard[];
  prepLog?: PrepLog[];
  /** Speaking measures only. Audio lives in IndexedDB. */
  speakLog?: SpeakTurn[];
  speakConsent?: boolean;
  speakStreak?: { day: string; n: number };
  /** Older-student speaking practice. Optional so a save from before Manch still loads. */
  manch?: ManchState;
}

/** Screen language. English is the default. Hindi and Kannada ship in the main dictionary. The other codes load src/locales/<code>.json. */
export type UiLang =
  | "en" | "ta" | "hi" | "kn" | "te" | "mr"
  | "bn" | "gu" | "ml" | "pa" | "or" | "as" | "ur"
  | "kok" | "ne" | "sa" | "sd" | "ks" | "doi" | "mni" | "brx" | "sat" | "mai";

export interface SpeakTurn {
  id: string;
  studentId: string;
  activity: string;
  at: string;
  talkSec: number;
  longestPause: number;
  wpm: number;
  differentWords: number;
  fillers: number;
  repeats: number;
  volume: number;
  pitchRange: number;
  targets: number;
  ideas: number;
}

export type ManchStage = "class11" | "undergrad" | "fresher";
export type ManchGoal = "job" | "admission" | "civil" | "pitch" | "debate" | "seminar";
export type ManchSpeak = "en" | "hi";

export interface ManchProfile {
  stage: ManchStage;
  goal: ManchGoal;
  lang: ManchSpeak;
  /** Undefined until the first recording consent screen. */
  consent?: boolean;
}

export interface ManchRep {
  id: string;
  drill: string;
  at: string;
  room: string;
  talkSec: number;
  limitSec: number;
  wpm: number;
  fillersPerMin: number;
  hedgesPerMin: number;
  upspeak: number;
  deliberate: number;
  deadAir: number;
  signposts: number;
  strongStart: boolean;
  timeOk: boolean;
  beforeBell: boolean;
  trailingOff: boolean;
  pauseHit: number;
  good: boolean;
  clipId?: string;
  /** Recognised words, kept for the debrief. Never placed on a share card. */
  transcript: string;
  melody?: number | null;
  loudness?: number | null;
}

export interface ManchAnswer {
  qid: string;
  prompt: string;
  talkSec: number;
  limitSec: number;
  fillers: number;
  fillersPerMin: number;
  wpm: number;
  signposts: number;
  strongStart: boolean;
  timeOk: boolean;
  upspeak: number;
  keysHit: number;
  keyCount: number;
  clipId?: string;
  restartSec?: number;
  melody?: number | null;
  loudness?: number | null;
  silences?: number;
}

export interface ManchSession {
  id: string;
  room: string;
  at: string;
  pressure: boolean;
  answers: ManchAnswer[];
  win: string;
  fix: string;
}

export interface ManchMentor {
  id: string;
  repId: string;
  clarity: number;
  structure: number;
  presence: number;
  answer: number;
  note: string;
  at: string;
}

export interface ManchVideo {
  id: string;
  at: string;
  lookedUp: boolean;
  hands: boolean;
  smiled: boolean;
}

export interface ManchState {
  profile?: ManchProfile;
  reps: ManchRep[];
  sessions: ManchSession[];
  mentors: ManchMentor[];
  streak?: { day: string; n: number };
  videos?: ManchVideo[];
  cameraOn?: boolean;
  cameraConsent?: boolean;
}

export const LEVELS: Level[] = ["letters", "words", "sentences", "paragraph", "story"];

export const BENCHMARK: Record<Level, number> = {
  letters: 40,
  words: 30,
  sentences: 45,
  paragraph: 55,
  story: 60,
};

export const LEVEL_NAME: Record<Level, string> = {
  letters: "Letters",
  words: "Words",
  sentences: "Sentences",
  paragraph: "Paragraph",
  story: "Story",
};

export const DIAGNOSIS_NAME: Record<Diagnosis, string> = {
  decoding: "Decoding",
  speed: "Speed",
  phrasing: "Phrasing",
  comprehension: "Comprehension",
};

/** Letters and words are short. A story still gets a full minute. */
export function listenSeconds(level: Level): number {
  if (level === "letters") return 15;
  if (level === "words") return 30;
  return 60;
}
