import type { Lang, Word } from "../types";
import { speechTag } from "../langs";
import { saveClip } from "./audioStore";
import { openEar, pitchRose, voicedBursts, type EarFrame } from "./capture";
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
  onresult: ((event: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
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

export function startWebSpeech(lang: string, onWords: (words: Word[]) => void, onInterim?: (text: string[]) => void): { stop: () => void } {
  const Ctor = recognitionCtor();
  if (!Ctor) throw new Error("no-speech");
  const rec = new Ctor();
  rec.lang = speechTag(lang);
  rec.continuous = true;
  rec.interimResults = true;
  const origin = performance.now();
  let stopped = false;
  rec.onresult = (event) => {
    const fresh: Word[] = [];
    const partial: string[] = [];
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result.isFinal) partial.push(result[0].transcript);
      if (!result.isFinal) continue;
      const alt = result[0];
      const pieces = alt.transcript.trim().split(/\s+/).filter(Boolean);
      if (!pieces.length) continue;
      const confidence = alt.confidence > 0 ? alt.confidence : 0.8;
      const now = (performance.now() - origin) / 1000;
      const each = 0.3;
      pieces.forEach((piece, index) => {
        const wordEnd = now - (pieces.length - 1 - index) * 0.05;
        fresh.push({
          text: piece,
          start: Math.max(0, wordEnd - each),
          end: wordEnd,
          confidence,
        });
      });
    }
    onInterim?.(partial);
    if (fresh.length) onWords(fresh);
  };
  rec.onerror = () => {
    /* the read screen surfaces a blocked mic if nothing arrives */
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
  return {
    stop() {
      stopped = true;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
  };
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
  stop: () => Promise<{ words: Word[]; audioId?: string; frames: EarFrame[] }>;
  level: () => number;
}

export async function startLive(lang: Lang, onWords: (words: Word[]) => void, audioId: string, onInterim?: (text: string[]) => void): Promise<LiveSession> {
  const ear = await openEar();
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;
  try {
    recorder = new MediaRecorder(ear.stream);
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.start();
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
      let saved: string | undefined;
      if (chunks.length) {
        const blob = new Blob(chunks, { type: chunks[0].type || "audio/webm" });
        if (import.meta.env.VITE_STT_URL) {
          try {
            words = await indianTranscribe(blob, lang);
            // no word timings from the engine: time them from the voice bursts
            if (words.every((word) => !word.start && !word.end)) words = retimed(words, bursts, pitches);
          } catch {
            /* keep the Web Speech transcript */
          }
        }
        try {
          await saveClip(audioId, blob);
          saved = audioId;
        } catch {
          saved = undefined;
        }
      }
      return { words, audioId: saved, frames };
    },
  };
}

/** Hold-to-talk. `stop` returns the transcript. `onRms` is the live capture level. */
export async function holdTalk(lang: string, onRms: (level: number) => void): Promise<{ stop: () => string }> {
  window.speechSynthesis?.cancel();
  const ear = await openEar();
  let text = "";
  const timer = window.setInterval(() => onRms(ear.frames.at(-1)?.rms ?? 0), 50);
  let handle: { stop: () => void } | null = null;
  try {
    handle = startWebSpeech(lang, (words) => {
      text = `${text} ${words.map((word) => word.text).join(" ")}`.trim();
    });
  } catch {
    handle = null;
  }
  return {
    stop() {
      window.clearInterval(timer);
      handle?.stop();
      ear.stop();
      onRms(0);
      return text.trim();
    },
  };
}

export function listenOnce(lang: string, ms = 6000): Promise<string> {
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
