import { pitchRose } from "../speech/capture";
import { dayKey, nextStreak } from "../score/habit";
import { countFillers } from "../score/filler";
import { measureSpeaking } from "../score/speaking";
import type { ManchGoal } from "../types";

export const PACE_LO = 120; // provisional: calibrate with real speakers
export const PACE_HI = 160; // provisional: calibrate with real speakers
export const DEAD_AIR_SEC = 3; // provisional: calibrate with real speakers
export const DELIBERATE_LO = 0.5; // provisional: calibrate with real speakers
export const DELIBERATE_HI = 2; // provisional: calibrate with real speakers
export const STRONG_START_SEC = 5; // provisional: calibrate with real speakers
export const TIME_BAND = 0.1; // provisional: calibrate with real speakers
export const RUSH_WPM = 170; // provisional: calibrate with real speakers
export const DRAG_WPM = 100; // provisional: calibrate with real speakers
export const PLAN_WPM = 140; // provisional: calibrate with real speakers
export const ROOM_FILLER_MAX = 6; // provisional: calibrate with real speakers
export const LADDER_REPS = 5; // provisional: calibrate with real speakers
export const PRESSURE_LIMIT = 0.85; // provisional: calibrate with real speakers
export const TRAIL_RATIO = 0.55; // provisional: calibrate with real speakers
export const UPSPEAK_HEAVY = 0.5; // provisional: calibrate with real speakers
export const FILLER_SHARE = 0.5; // provisional: calibrate with real speakers
export const TWO_MIN_SEC = 120; // provisional: calibrate with real speakers
export const MELODY_FLAT = 2; // provisional: calibrate with real speakers
export const MELODY_VARIED = 6; // provisional: calibrate with real speakers

export const HEDGES: Record<"en" | "hi", string[]> = {
  en: ["i think", "kind of", "sort of", "basically", "like", "actually"],
  hi: ["मुझे लगता है", "शायद", "जैसे", "असल में", "काफी", "मतलब"],
};

const SIGNPOSTS: Record<string, Record<"en" | "hi", string[]>> = {
  prep: {
    en: ["the point", "first", "firstly", "because", "the reason", "for example", "for instance", "to sum up", "in short"],
    hi: ["बात यह", "पहली बात", "क्योंकि", "कारण यह", "उदाहरण", "संक्षेप में"],
  },
  star: {
    en: ["the situation", "my task", "i did", "the action", "the result was", "as a result"],
    hi: ["स्थिति यह", "मेरा काम", "मैंने किया", "नतीजा यह", "परिणाम यह"],
  },
  open: {
    en: ["today i", "i will", "let me start"],
    hi: ["आज मैं", "मैं बताऊँगा", "शुरुआत यह"],
  },
  close: {
    en: ["to sum up", "in closing", "the point is"],
    hi: ["संक्षेप में", "अंत में", "बात यह"],
  },
};

export const LADDER = [
  { id: "classroom", en: "Classroom", hi: "कक्षा", kn: "ತರಗತಿ" },
  { id: "seminar", en: "Seminar hall", hi: "सेमिनार हॉल", kn: "ಸೆಮಿನಾರ್ ಹಾಲ್" },
  { id: "placement", en: "Placement panel", hi: "प्लेसमेंट पैनल", kn: "ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಪ್ಯಾನೆಲ್" },
  { id: "boardroom", en: "Boardroom", hi: "बोर्डरूम", kn: "ಬೋರ್ಡ್‌ರೂಮ್" },
  { id: "main", en: "Main stage", hi: "मुख्य मंच", kn: "ಮುಖ್ಯ ವೇದಿಕೆ" },
] as const;

export interface TimedWord {
  text: string;
  start: number;
  end: number;
}

export interface ManchFrame {
  t: number;
  rms: number;
  f0: number | null;
}

export interface KeyPhrase {
  en: string;
  hi: string;
}

export interface FollowUp {
  key: KeyPhrase;
  en: string;
  hi: string;
}

export interface BankQ {
  id: string;
  persona: 0 | 1 | 2;
  en: string;
  hi: string;
  keys: KeyPhrase[];
  follow: FollowUp[];
}

export interface Asked {
  qid: string;
  heard: string;
}

export interface ManchMeasures {
  talkSec: number;
  wpm: number;
  fillers: number;
  fillersPerMin: number;
  hedges: number;
  hedgesPerMin: number;
  upspeak: number;
  deliberate: number;
  deadAir: number;
  signposts: string[];
  strongStart: boolean;
  timeOk: boolean;
  beforeBell: boolean;
  trailingOff: boolean;
  paceOk: boolean;
  pauseHit: number;
  topWord: string;
  tokens: number;
  /** Semitone span of the voice. Null when no pitch was captured. */
  melody: number | null;
  /** Loudness above the noise floor, in dB. Null when no pitch was captured. */
  loudness: number | null;
}

export interface Coach {
  win: string;
  fix: string;
  next: string;
  word: string;
}

const STOP = new Set("a an the and or to of in on for is it that this with i we you was were be as at from by are our your their they them will just into about".split(" "));

export function signpostList(drill: string, lang: "en" | "hi"): string[] {
  return SIGNPOSTS[drill]?.[lang] ?? [];
}

export function countPhrases(words: string[], phrases: string[]): { count: number; top: string; list: string[] } {
  const clean = words.map((word) => word.toLowerCase().replace(/[.,!?;:"'।]/g, ""));
  const sorted = [...phrases].sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length);
  const list: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    for (const phrase of sorted) {
      const parts = phrase.split(/\s+/);
      if (clean.slice(i, i + parts.length).join(" ") === phrase) {
        list.push(phrase);
        i += parts.length - 1;
        break;
      }
    }
  }
  const tally = new Map<string, number>();
  for (const phrase of list) tally.set(phrase, (tally.get(phrase) ?? 0) + 1);
  let top = "";
  let best = 0;
  for (const [phrase, n] of tally) {
    if (n > best) {
      best = n;
      top = phrase;
    }
  }
  return { count: list.length, top, list };
}

export function scoreTurn(input: {
  words: TimedWord[];
  frames?: ManchFrame[];
  lang: "en" | "hi";
  limitSec: number;
  drill: string;
  marks?: number;
}): ManchMeasures {
  const words = input.words.filter((word) => word.text.trim());
  const base = measureSpeaking({
    words,
    frames: input.frames,
    lang: input.lang,
    keys: signpostList(input.drill, input.lang),
  });
  const minutes = Math.max(base.talkSec / 60, words.length ? 1 / 60 : 0);
  const hedges = countPhrases(words.map((word) => word.text), HEDGES[input.lang]);
  const fillers = countFillers(words.map((word) => word.text), input.lang);
  const gaps: number[] = [];
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap > 0.05) gaps.push(gap);
  }
  const deliberate = gaps.filter((gap) => gap >= DELIBERATE_LO && gap <= DELIBERATE_HI).length;
  const deadAir = gaps.filter((gap) => gap > DEAD_AIR_SEC).length;
  const heard = words.map((word) => word.text).join(" ").toLowerCase();
  const posts = signpostList(input.drill, input.lang).filter((phrase) => heard.includes(phrase));
  const early = words.filter((word) => word.start < STRONG_START_SEC);
  const earlyText = early.map((word) => word.text);
  const strongStart = early.length > 0
    && countFillers(earlyText, input.lang).count === 0
    && countPhrases(earlyText, HEDGES[input.lang]).count === 0;
  const limit = input.limitSec;
  const timeOk = limit > 0 && Math.abs(base.talkSec - limit) / limit <= TIME_BAND;
  const marks = input.marks ?? 0;
  const topWord = hedges.top || fillers.list[0] || (input.lang === "hi" ? "मतलब" : "basically");
  const heardPitch = (input.frames ?? []).some((frame) => frame.f0 && frame.rms > 0);
  return {
    tokens: words.length,
    talkSec: base.talkSec,
    wpm: base.wpm,
    fillers: base.fillers,
    fillersPerMin: minutes ? base.fillers / minutes : 0,
    hedges: hedges.count,
    hedgesPerMin: minutes ? hedges.count / minutes : 0,
    upspeak: upspeakShare(words, input.frames ?? []),
    deliberate,
    deadAir,
    signposts: posts,
    strongStart,
    timeOk,
    beforeBell: base.talkSec <= limit + 0.05,
    trailingOff: trailed(words, input.frames ?? []),
    paceOk: base.wpm >= PACE_LO && base.wpm <= PACE_HI,
    pauseHit: marks <= 0 ? 1 : Math.min(1, deliberate / marks),
    topWord,
    melody: heardPitch ? Math.round(base.pitchRange * 10) / 10 : null,
    loudness: heardPitch ? Math.round(base.volume) : null,
  };
}

/** Flat, some lift, or a varied melody. Null pitch stays unnamed. */
export function melodyWord(semitones: number | null): "Needs a microphone" | "Flat" | "Some lift" | "Varied" {
  if (semitones == null) return "Needs a microphone";
  if (semitones < MELODY_FLAT) return "Flat";
  if (semitones < MELODY_VARIED) return "Some lift";
  return "Varied";
}

/** An answer or a short pitch should land inside about two minutes. */
export function twoMinute(talkSec: number): "Within two minutes" | "Past two minutes" {
  return talkSec <= TWO_MIN_SEC ? "Within two minutes" : "Past two minutes";
}

function upspeakShare(words: TimedWord[], frames: ManchFrame[]): number {
  if (!words.length || !frames.length) return 0;
  const bounds: number[] = [];
  for (let i = 1; i < words.length; i++) {
    if (words[i].start - words[i - 1].end >= 0.45) bounds.push(words[i - 1].end);
  }
  bounds.push(words[words.length - 1].end);
  let rose = 0;
  let checked = 0;
  for (const at of bounds) {
    const samples = frames.filter((frame) => frame.f0 && frame.t <= at && frame.t >= at - 0.7).map((frame) => frame.f0 as number);
    if (samples.length < 6) continue;
    checked += 1;
    if (pitchRose(samples)) rose += 1;
  }
  return checked ? rose / checked : 0;
}

function trailed(words: TimedWord[], frames: ManchFrame[]): boolean {
  if (words.length < 2 || frames.length < 8) return false;
  const t0 = words[0].start;
  const t1 = words[words.length - 1].end;
  const span = Math.max(0.2, t1 - t0);
  const avg = (lo: number, hi: number) => {
    const slice = frames.filter((frame) => frame.t >= lo && frame.t <= hi);
    if (!slice.length) return 0;
    return slice.reduce((sum, frame) => sum + frame.rms, 0) / slice.length;
  };
  const mid = avg(t0 + span * 0.4, t0 + span * 0.6);
  const end = avg(t0 + span * 0.8, t1 + 0.05);
  return mid > 0 && end < mid * TRAIL_RATIO;
}

/** Exactly one win, one fix, and one next rep. Keys are English sentences translated in strings.ts. */
export function coach(m: ManchMeasures, drill: string): Coach {
  const word = m.topWord || "basically";
  if (m.talkSec < 1 || m.wpm === 0) {
    return { win: "You took the stage", fix: "We heard silence", next: "Try again and say one clear sentence", word };
  }
  const hedgeShare = m.hedges / Math.max(1, m.tokens);
  const fillerShare = m.fillers / Math.max(1, m.tokens);
  if (fillerShare >= FILLER_SHARE || hedgeShare >= 0.4) {
    return { win: "You used the full turn", fix: "Fillers crowded out the point", next: "Try again with no '{word}'", word };
  }
  if (!m.timeOk && m.talkSec > 0 && !m.beforeBell) {
    return { win: "You finished the idea", fix: "You ran past the bell", next: "Try again and stop within the time", word };
  }
  if (!m.timeOk && m.beforeBell) {
    return { win: "You stopped on time", fix: "The turn ended well before the bell", next: "Try again and use the full time", word };
  }
  if (m.upspeak >= UPSPEAK_HEAVY) {
    return { win: "You kept the words coming", fix: "Sentences rose at the end", next: "Try again and land the last word down", word };
  }
  if (drill === "jam" && m.deadAir > 0) {
    return { win: "You stayed with the topic", fix: "A pause ran past three seconds", next: "Try again with no pause over 3 seconds", word };
  }
  if ((drill === "open" || drill === "close") && m.trailingOff) {
    return { win: "The opening was clean", fix: "The last line trailed off", next: "Try again and finish the last word at full volume", word };
  }
  if (drill === "power" && m.pauseHit < 1) {
    return { win: "You read the piece", fix: "Pauses missed the slash marks", next: "Try again and pause at every slash", word };
  }
  if ((drill === "prep" || drill === "star") && m.signposts.length < 2) {
    return { win: "You answered in time", fix: "The structure cues were missing", next: "Try again and say the cue words out loud", word };
  }
  if (!m.strongStart) {
    return { win: "You reached the point", fix: "The first five seconds had a filler", next: "Try again with a clean first sentence", word };
  }
  if (!m.paceOk) {
    return { win: "You held the thread", fix: "Pace sat outside the band", next: "Try again between 120 and 160 words a minute", word };
  }
  return { win: "Pace, pauses and a clean start", fix: "Keep one sharper example next time", next: "Try again once more, then take a harder drill", word };
}

export function isGoodRep(m: Pick<ManchMeasures, "timeOk" | "strongStart" | "fillersPerMin" | "wpm">): boolean {
  return m.timeOk && m.strongStart && m.fillersPerMin <= ROOM_FILLER_MAX && m.wpm >= PACE_LO && m.wpm <= PACE_HI;
}

export function ladderIndex(reps: { room: string; good: boolean }[]): number {
  let index = 0;
  for (let i = 0; i < LADDER.length - 1; i++) {
    const count = reps.filter((rep) => rep.room === LADDER[i].id && rep.good).length;
    if (count >= LADDER_REPS) index = i + 1;
    else break;
  }
  return index;
}

export function bumpStreak(prev: { day: string; n: number } | undefined, today = dayKey()): { day: string; n: number } {
  return { day: today, n: nextStreak(prev?.day, today, prev?.n ?? 0) };
}

export function personalBests(reps: { fillersPerMin: number; talkSec: number; strongStart: boolean; timeOk: boolean }[]) {
  if (!reps.length) return { lowestFillers: null as number | null, longestCleanSec: 0, timeHits: 0 };
  const clean = reps.filter((rep) => rep.fillersPerMin === 0 && rep.strongStart);
  return {
    lowestFillers: Math.min(...reps.map((rep) => rep.fillersPerMin)),
    longestCleanSec: clean.reduce((max, rep) => Math.max(max, rep.talkSec), 0),
    timeHits: reps.filter((rep) => rep.timeOk).length,
  };
}

export function missedKeys(heard: string, keys: KeyPhrase[], lang: "en" | "hi"): KeyPhrase[] {
  const text = heard.toLowerCase();
  return keys.filter((key) => !text.includes((lang === "hi" ? key.hi : key.en).toLowerCase()));
}

export function nextQuestion(questions: BankQ[], history: Asked[], lang: "en" | "hi"): BankQ | null {
  if (history.length >= 5) return null;
  const last = history[history.length - 1];
  if (last && !last.qid.includes("::")) {
    const question = questions.find((item) => item.id === last.qid);
    if (question) {
      const missed = missedKeys(last.heard, question.keys, lang)[0];
      if (missed) {
        const follow = question.follow.find((item) => (lang === "hi" ? item.key.hi : item.key.en) === (lang === "hi" ? missed.hi : missed.en));
        const id = `${question.id}::${lang === "hi" ? missed.hi : missed.en}`;
        if (follow && !history.some((item) => item.qid === id)) {
          return { ...question, id, en: follow.en, hi: follow.hi, keys: [], follow: [] };
        }
      }
    }
  }
  const asked = new Set(history.map((item) => item.qid.split("::")[0]));
  return questions.find((item) => !asked.has(item.id)) ?? null;
}

export function interruptAt(limit: number, rnd: number): number {
  const unit = Math.min(1, Math.max(0, rnd));
  return limit * (0.4 + unit * 0.2);
}

export function strictLimit(limit: number, pressure: boolean): number {
  return pressure ? Math.round(limit * PRESSURE_LIMIT) : limit;
}

export function recoverySec(firstWordStart: number): number {
  return Math.max(0, firstWordStart);
}

export interface Section {
  title: string;
  body: string;
  words: number;
  planSec: number;
}

export function splitScript(text: string): Section[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const chunks: { title: string; lines: string[] }[] = [];
  let title = "Opening";
  let buf: string[] = [];
  const flush = () => {
    if (buf.some((line) => line.trim())) chunks.push({ title, lines: buf });
    buf = [];
  };
  for (const line of lines) {
    const heading = /^##\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      title = heading[1].trim() || `Part ${chunks.length + 1}`;
      continue;
    }
    if (!line.trim()) {
      if (buf.length) {
        flush();
        title = `Part ${chunks.length + 1}`;
      }
      continue;
    }
    buf.push(line);
  }
  flush();
  return chunks.map((chunk) => {
    const body = chunk.lines.join("\n");
    const words = body.split(/\s+/).filter(Boolean).length;
    return { title: chunk.title, body, words, planSec: Math.max(1, Math.round((words / PLAN_WPM) * 60)) };
  });
}

export function coverage(body: string, heard: string): number {
  const keys = [...new Set(body.toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/).filter((word) => word.length > 3 && !STOP.has(word)))];
  if (!keys.length) return 1;
  const text = heard.toLowerCase();
  return keys.filter((key) => text.includes(key)).length / keys.length;
}

export function alignSections(sections: Section[], words: TimedWord[]) {
  const heard = words.map((word) => word.text.toLowerCase());
  let cursor = 0;
  return sections.map((section) => {
    const tokens = section.body.toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/).filter((word) => word.length > 2);
    const from = cursor;
    for (const token of tokens) {
      const found = heard.slice(cursor, cursor + 12).findIndex((word) => word.includes(token) || token.includes(word.replace(/[^a-z0-9\u0900-\u097F]/g, "")));
      if (found >= 0) cursor += found + 1;
    }
    const slice = words.slice(from, Math.max(cursor, from));
    const sec = slice.length ? Math.max(0, slice[slice.length - 1].end - slice[0].start) : 0;
    const wpm = sec > 0 ? Math.round((slice.length / sec) * 60) : 0;
    const pace = wpm > RUSH_WPM ? "rushed" as const : wpm > 0 && wpm < DRAG_WPM ? "dragged" as const : "steady" as const;
    return { sec, wpm, covered: coverage(section.body, slice.map((word) => word.text).join(" ")), pace };
  });
}

export function audienceQuestions(script: string, lang: "en" | "hi"): string[] {
  const keys = [...new Set(script.toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/).filter((word) => word.length > 4 && !STOP.has(word)))].slice(0, 3);
  while (keys.length < 3) keys.push(lang === "hi" ? "बात" : "point");
  if (lang === "hi") {
    return [
      `${keys[0]} श्रोता के लिए क्यों ज़रूरी है?`,
      `${keys[1]} का एक उदाहरण दीजिए।`,
      `अगर ${keys[2]} गड़बड़ हो जाए, तो क्या बदलता है?`,
    ];
  }
  return [
    `Why does ${keys[0]} matter to the listener?`,
    `Give one example of ${keys[1]}.`,
    `What changes if ${keys[2]} goes wrong?`,
  ];
}

export function pauseMarks(script: string): number {
  return (script.match(/\//g) ?? []).length;
}

export function wordsFromTyping(text: string, wpm = PLAN_WPM): TimedWord[] {
  const step = 60 / wpm;
  let clock = 0;
  const out: TimedWord[] = [];
  for (const raw of text.split(/\s+/)) {
    if (!raw) continue;
    if (raw === "/") {
      clock += 0.8;
      continue;
    }
    const spoken = raw.replace(/^\/+|\/+$/g, "");
    if (!spoken) {
      clock += 0.8;
      continue;
    }
    out.push({ text: spoken, start: clock, end: clock + Math.max(0.05, step - 0.02) });
    clock += step;
  }
  return out;
}

export function roomForGoal(goal: ManchGoal): "placement" | "admission" | "civil" | "investor" | "conference" {
  if (goal === "job") return "placement";
  if (goal === "admission") return "admission";
  if (goal === "civil") return "civil";
  if (goal === "pitch") return "investor";
  return "conference";
}

export function elevatorSeconds(goal: ManchGoal): 30 | 60 {
  return goal === "job" || goal === "pitch" ? 30 : 60;
}
