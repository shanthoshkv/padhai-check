import type { Lang, Word } from "../types";
import { speechTag } from "../langs";
import { saveClip } from "./audioStore";
import { openEar, pitchRose, voicedBursts, type EarFrame } from "./capture";
import { stopSpeaking } from "./tts";
import { encodeWav } from "./wav";

/**
 * Child speech-to-text. One module, three engines:
 * - demo: scripted words with real timestamps
 * - webSpeech: browser recognition, timed from the microphone
 * - indian: POST the recording to VITE_STT_URL and expect
 *   { words: [{ text, start, end, confidence }] }
 *   If that call fails, the Web Speech words are kept.
 */



export function indianEngineConfigured(): boolean {
  return Boolean(import.meta.env.VITE_STT_URL);
}

interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface RecognitionResult {
  isFinal: boolean;
  length?: number;
  [index: number]: RecognitionAlternative;
  0: RecognitionAlternative;
}

interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function playDemo(words: Word[], onWord: (word: Word) => void, onDone: () => void, speed = 1) {
  const timers = words.map((word) => window.setTimeout(() => onWord(word), (word.start * 1000) / speed));
  const end = words.reduce((max, word) => Math.max(max, word.end), 0);
  const done = window.setTimeout(onDone, (end * 1000) / speed + 250);
  return {
    stop() {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(done);
    },
  };
}

export function startWebSpeech(lang: string, onWords: (words: Word[]) => void, onInterim?: (text: string[]) => void, choose?: (guesses: string[]) => string): { stop: () => void; finish: () => Promise<void>; error: () => string } {
  const Ctor = recognitionCtor();
  if (!Ctor) throw new Error("no-speech");
  const rec = new Ctor();
  rec.lang = speechTag(lang);
  rec.continuous = true;
  rec.interimResults = true;
  if (choose) rec.maxAlternatives = 5;
  const origin = performance.now();
  let stopped = false;
  let pending = "";
  let failure = "";
  const timed = (transcript: string, score: number): Word[] => {
    const pieces = transcript.trim().split(/\s+/).filter(Boolean);
    const confidence = score > 0 ? score : 0.8;
    const now = (performance.now() - origin) / 1000;
    return pieces.map((piece, index) => {
      const end = now - (pieces.length - 1 - index) * 0.05;
      return { text: piece, start: Math.max(0, end - 0.3), end, confidence };
    });
  };
  rec.onresult = (event) => {
    const fresh: Word[] = [];
    const partial: string[] = [];
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result.isFinal) partial.push(result[0].transcript);
      if (!result.isFinal) continue;
      const said = choose ? choose(Array.from({ length: result.length ?? 1 }, (_, n) => result[n].transcript)) : result[0].transcript;
      fresh.push(...timed(said, result[0].confidence));
    }
    pending = partial.join(" ");
    onInterim?.(partial);
    if (fresh.length) onWords(fresh);
  };
  rec.onerror = (event) => {
    failure = event?.error ?? "error";
  };
  rec.onend = () => {
    if (stopped) return;
    try {
      rec.start();
    } catch {
      /* already running */
    }
  };
  rec.start();
  const handle = {
    error: () => failure,
    /** Ask for the last words and wait for them, then stop. */
    finish: () =>
      new Promise<void>((resolve) => {
        const done = () => {
          window.clearTimeout(timer);
          handle.stop();
          resolve();
        };
        const timer = window.setTimeout(done, 2000);
        stopped = true;
        rec.onend = done;
        try {
          rec.stop();
        } catch {
          done();
        }
      }),
    stop() {
      stopped = true;
      rec.onend = null;
      // The engine finalises only after a pause, and after stop() it is too late. Keep what it has so far.
      rec.onresult = null;
      const tail = timed(pending, 0);
      pending = "";
      if (tail.length) onWords(tail);
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
  };
  return handle;
}

/** Recorded blob (WebM/Opus etc.) -> 16 kHz mono 16-bit WAV, which Bhashini accepts. */
export async function toWav16k(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const frames = Math.max(1, Math.ceil(decoded.duration * 16000));
    const off = new OfflineAudioContext(1, frames, 16000); // resamples and downmixes on render
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return new Blob([encodeWav(rendered.getChannelData(0), 16000)], { type: "audio/wav" });
  } finally {
    void ctx.close();
  }
}

export async function indianTranscribe(input: Blob, lang: Lang): Promise<Word[]> {
  const url = import.meta.env.VITE_STT_URL;
  if (!url) throw new Error("VITE_STT_URL is not set");
  // a conversion failure throws, and startLive falls back to the Web Speech words
  const blob = await toWav16k(input);
  const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}lang=${lang}`, {
    method: "POST",
    headers: { "Content-Type": "audio/wav" },
    body: blob,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`STT ${response.status}`);
  const data = (await response.json()) as { words?: { text?: string; word?: string; start?: number; end?: number; confidence?: number }[] };
  return (data.words ?? [])
    .map((word) => ({
      text: String(word.text ?? word.word ?? ""),
      start: Number(word.start ?? 0),
      end: Number(word.end ?? 0),
      confidence: Number(word.confidence ?? 0.8),
    }))
    .filter((word) => word.text);
}

export function retimed(words: Word[], bursts: { start: number; end: number }[], pitches: number[]): Word[] {
  const timed = words.map((word, index) => {
    const burst = bursts[index];
    return burst ? { ...word, start: burst.start, end: Math.max(burst.end, burst.start + 0.05) } : word;
  });
  if (!pitchRose(pitches) || !timed.length) return timed;
  const last = timed[timed.length - 1];
  timed[timed.length - 1] = { ...last, pitchRise: true };
  return timed;
}

export interface LiveSession {
  stop: () => Promise<{ words: Word[]; audioId?: string; frames: EarFrame[]; blob?: Blob }>;
  level: () => number;
}

export async function startLive(lang: Lang, onWords: (words: Word[]) => void, audioId: string, onInterim?: (text: string[]) => void): Promise<LiveSession> {
  stopSpeaking();
  const ear = await openEar();
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;
  try {
    recorder = new MediaRecorder(ear.stream);
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.start(250);
  } catch {
    recorder = null;
  }
  const heard: Word[] = [];
  let engine: { stop: () => void } | null = null;
  try {
    engine = startWebSpeech(lang, (words) => {
      heard.push(...words);
      onWords(words);
    }, onInterim);
  } catch {
    engine = null;
  }
  return {
    level: () => ear.frames.at(-1)?.rms ?? 0,
    async stop() {
      engine?.stop();
      if (recorder && recorder.state !== "inactive") {
        await new Promise<void>((resolve) => {
          recorder!.onstop = () => resolve();
          recorder!.stop();
        });
      }
      const frames = ear.frames.map((frame) => ({ ...frame }));
      const bursts = voicedBursts(frames);
      const pitches = frames.flatMap((frame) => (frame.f0 ? [frame.f0] : []));
      ear.stop();
      let words = retimed(heard, bursts, pitches);
      const blob = new Blob(chunks, { type: chunks[0]?.type || "audio/webm" });
      if (chunks.length && import.meta.env.VITE_STT_URL) {
        try {
          words = await indianTranscribe(blob, lang);
          if (words.every((word) => !word.start && !word.end)) words = retimed(words, bursts, pitches);
        } catch {
          /* keep the Web Speech transcript */
        }
      }
      let saved: string | undefined;
      try {
        await saveClip(audioId, blob);
        saved = audioId;
      } catch {
        saved = undefined;
      }
      return { words, audioId: saved, frames, blob };
    },
  };
}

/** Hold-to-talk. `stop` returns the transcript. `onRms` is the live capture level. */
export async function holdTalk(lang: string, onRms: (level: number) => void, choose?: (guesses: string[]) => string): Promise<{ stop: () => Promise<string>; error: () => string }> {
  stopSpeaking();
  const ear = await openEar();
  let text = "";
  const timer = window.setInterval(() => onRms(ear.frames.at(-1)?.rms ?? 0), 50);
  let handle: ReturnType<typeof startWebSpeech> | null = null;
  try {
    handle = startWebSpeech(lang, (words) => {
      text = `${text} ${words.map((word) => word.text).join(" ")}`.trim();
    }, undefined, choose);
  } catch {
    handle = null;
  }
  return {
    error: () => (handle ? handle.error() : "no speech engine in this browser"),
    async stop() {
      window.clearInterval(timer);
      await handle?.finish();
      ear.stop();
      onRms(0);
      return text.trim();
    },
  };
}

export function listenOnce(lang: string, ms = 6000): Promise<string> {
  stopSpeaking();
  return new Promise((resolve) => {
    let text = "";
    let handle: { stop: () => void } | null = null;
    const timer = window.setTimeout(() => {
      handle?.stop();
      resolve(text.trim());
    }, ms);
    try {
      handle = startWebSpeech(lang, (words) => {
        text = `${text} ${words.map((word) => word.text).join(" ")}`.trim();
      });
    } catch {
      window.clearTimeout(timer);
      resolve("");
    }
  });
}
