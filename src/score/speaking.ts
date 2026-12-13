import type { EarFrame } from "../speech/capture";
import type { Lang, Passage } from "../types";
import { countFillers } from "./filler";
import { scoreProsody } from "./prosody";
import { retellScore } from "./retell";

// provisional: calibrate with teachers
export const SILENCE_SEC = 1;
const LOUD_DB = -18;

export interface SpeakMeasures {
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

export function measureSpeaking(input: {
  words: { text: string; start?: number; end?: number }[];
  frames?: EarFrame[];
  lang: Lang;
  keys?: string[];
  targets?: string[];
  passage?: Passage;
}): SpeakMeasures {
  const words = input.words.filter((word) => word.text.trim());
  const texts = words.map((word) => word.text);
  const start = words.find((word) => word.start != null)?.start ?? 0;
  const end = [...words].reverse().find((word) => word.end != null)?.end ?? (words.length ? words.length * 0.4 : 0);
  const talkSec = Math.max(0, end - start);
  let longestPause = 0;
  for (let i = 1; i < words.length; i++) {
    const gap = (words[i].start ?? 0) - (words[i - 1].end ?? 0);
    if (gap > longestPause) longestPause = gap;
  }
  const minutes = Math.max(talkSec / 60, words.length ? 1 / 60 : 0);
  const wpm = minutes ? Math.round(words.length / minutes) : 0;
  const differentWords = new Set(texts.map((word) => word.toLowerCase())).size;
  const fillers = countFillers(texts, input.lang).count;
  let repeats = 0;
  for (let i = 1; i < texts.length; i++) if (texts[i].toLowerCase() === texts[i - 1].toLowerCase()) repeats++;
  const heard = texts.join(" ").toLowerCase();
  const keys = input.keys ?? [];
  const targets = input.targets ?? [];
  const ideas = input.passage ? retellScore(heard, input.passage) : keys.length ? keys.filter((key) => heard.includes(key.toLowerCase())).length / keys.length : 0;
  const hit = targets.length ? targets.filter((key) => heard.includes(key.toLowerCase())).length / targets.length : 0;
  let volume = 0;
  let pitchRange = 0;
  if (input.frames?.length && words.length) {
    const pros = scoreProsody({
      frames: input.frames,
      tokens: texts.map((word) => ({ word, punct: "", status: "correct" as const })),
      wcpm: wpm,
      targetWcpm: 80,
      pauseRatio: talkSec ? longestPause / talkSec : 0,
      hesitations: fillers,
      noiseRms: 0.01,
    });
    volume = pros.volumeDb;
    pitchRange = pros.semitoneRange;
  }
  return { talkSec, longestPause, wpm, differentWords, fillers, repeats, volume, pitchRange, targets: hit, ideas };
}

/** Exactly one praise key and one tip key. */
export function feedback(measures: SpeakMeasures, _grade: number): { praise: string; tip: string } {
  if (measures.talkSec < SILENCE_SEC || measures.wpm === 0) return { praise: "You started", tip: "Say a few words next time" };
  const praise = measures.differentWords >= 8 ? "You used many different words" : measures.ideas >= 0.5 ? "You covered the main idea" : measures.longestPause < 1.5 ? "You kept going" : "That was clear";
  const tip = measures.fillers >= 3 ? "Leave out um and uh" : measures.repeats >= 2 ? "Say the next idea, not the same word" : measures.volume < LOUD_DB ? "Speak a little louder" : measures.pitchRange < 2 ? "Let your voice rise and fall" : measures.targets > 0 && measures.targets < 1 ? "Use one of the helpful words" : "Add one more detail";
  return { praise, tip };
}
