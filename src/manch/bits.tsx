import { useEffect, useRef, useState } from "react";
import { go } from "../router";
import { deleteClip } from "../speech/audioStore";
import type { EarFrame } from "../speech/capture";
import { startLive, type LiveSession } from "../speech/stt";
import { speak } from "../speech/tts";
import type { Word } from "../types";
import { mt } from "./strings";
import { scoreTurn, wordsFromTyping, type ManchFrame, type ManchMeasures, type TimedWord } from "./score";

type Part = { words: Word[]; frames: EarFrame[]; audioId?: string };

export interface TakeResult {
  measures: ManchMeasures;
  words: TimedWord[];
  transcript: string;
  clipId?: string;
  restartSec?: number;
  typed: boolean;
}

function merge(parts: Part[]): { words: TimedWord[]; frames: ManchFrame[]; restart?: number } {
  let shift = 0;
  const words: TimedWord[] = [];
  const frames: ManchFrame[] = [];
  let restart: number | undefined;
  parts.forEach((part, index) => {
    if (index > 0 && part.words[0]) restart = part.words[0].start;
    for (const word of part.words) words.push({ text: word.text, start: word.start + shift, end: word.end + shift });
    for (const frame of part.frames) frames.push({ t: frame.t + shift, rms: frame.rms, f0: frame.f0 });
    const last = part.words[part.words.length - 1]?.end ?? part.frames[part.frames.length - 1]?.t ?? 0;
    shift += last;
  });
  return { words, frames, restart };
}

export function MicTake({
  ui,
  lang,
  limit,
  drill,
  marks = 0,
  autoStart = false,
  interruptAtSec,
  interruptLine,
  onWords,
  onDone,
}: {
  ui: string;
  lang: "en" | "hi";
  limit: number;
  drill: string;
  marks?: number;
  autoStart?: boolean;
  interruptAtSec?: number;
  interruptLine?: string;
  onWords?: (words: string[]) => void;
  onDone: (result: TakeResult) => void;
}) {
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const live = useRef<LiveSession | null>(null);
  const parts = useRef<Part[]>([]);
  const acc = useRef(0);
  const origin = useRef(0);
  const done = useRef(false);
  const cut = useRef(false);
  const starting = useRef(false);
  const holdMode = useRef(true);
  const [on, setOn] = useState(false);
  const [hold, setHold] = useState(true);
  const [left, setLeft] = useState(limit);
  const [prep, setPrep] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [showType, setShowType] = useState(false);
  const [err, setErr] = useState("");
  const [level, setLevel] = useState(0);
  const onDoneRef = useRef(onDone);
  const onWordsRef = useRef(onWords);
  const heard = useRef<string[]>([]);
  onDoneRef.current = onDone;
  onWordsRef.current = onWords;
  holdMode.current = hold;

  function elapsed() {
    return acc.current + (live.current ? (performance.now() - origin.current) / 1000 : 0);
  }

  async function stopPart() {
    const current = live.current;
    live.current = null;
    setOn(false);
    if (!current) return;
    acc.current += (performance.now() - origin.current) / 1000;
    const part = await current.stop();
    parts.current.push(part);
  }

  async function startPart() {
    const id = `manch-${Date.now().toString(36)}-${parts.current.length}`;
    const session = await startLive(lang, (words) => {
      heard.current.push(...words.map((word) => word.text));
      onWordsRef.current?.(heard.current.slice());
    }, id);
    origin.current = performance.now();
    live.current = session;
    setOn(true);
    setErr("");
  }

  async function finish() {
    if (done.current) return;
    done.current = true;
    window.speechSynthesis?.cancel();
    await stopPart();
    const merged = merge(parts.current);
    const measures = scoreTurn({ words: merged.words, frames: merged.frames, lang, limitSec: limit, drill, marks });
    onDoneRef.current({
      measures,
      words: merged.words,
      transcript: merged.words.map((word) => word.text).join(" "),
      clipId: parts.current.find((part) => part.audioId)?.audioId,
      restartSec: merged.restart,
      typed: false,
    });
  }

  async function begin() {
    if (done.current || live.current || starting.current) return;
    starting.current = true;
    try {
      await startPart();
    } catch {
      setErr(tr("Microphone blocked. You can type the words."));
      setShowType(true);
    } finally {
      starting.current = false;
    }
  }

  useEffect(() => {
    if (!autoStart) return;
    void begin();
    // begin is stable enough for the mount of each question
    // eslint is not configured; the empty deps are intentional for one start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => {
      const now = elapsed();
      setLeft(Math.max(0, limit - now));
      setLevel(live.current?.level() ?? 0);
      if (interruptAtSec != null && interruptLine && !cut.current && now >= interruptAtSec && now < limit - 0.4) {
        cut.current = true;
        void (async () => {
          await stopPart();
          await speak(interruptLine, lang);
          if (!done.current) await startPart().catch(() => setErr(tr("Microphone blocked. You can type the words.")));
        })();
      }
      if (now >= limit) void finish();
    }, 200);
    return () => window.clearInterval(id);
  }, [on, limit, interruptAtSec, interruptLine, lang]);

  useEffect(() => {
    if (prep == null) return;
    if (prep <= 0) {
      setPrep(null);
      void begin();
      return;
    }
    const id = window.setTimeout(() => setPrep((value) => (value == null ? value : value - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [prep]);

  useEffect(() => {
    return () => {
      const current = live.current;
      live.current = null;
      window.speechSynthesis?.cancel();
      if (!current || done.current) return;
      void current.stop().then((part) => {
        if (part.audioId) void deleteClip(part.audioId);
      });
    };
  }, []);

  function scoreTyped() {
    if (done.current) return;
    done.current = true;
    const words = wordsFromTyping(typed);
    const measures = scoreTurn({ words, frames: [], lang, limitSec: limit, drill, marks });
    onDoneRef.current({
      measures,
      words,
      transcript: words.map((word) => word.text).join(" "),
      typed: true,
    });
  }

  const r = 62;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, left / Math.max(limit, 1)));
  return (
    <div className="m-grid">
      <p className="m-muted text-center">{tr("Browser speech recognition may send audio to the browser vendor.")}</p>
      {prep != null ? <p className="text-center text-[28px] font-bold" data-testid="manch-prep">{tr("Prep {n}", { n: prep })}</p> : null}
      <div className="m-stage">
        <svg className="m-ring" width="148" height="148" aria-hidden>
          <circle cx="74" cy="74" r={r} stroke="rgba(246,241,231,0.18)" strokeWidth="8" fill="none" />
          <circle cx="74" cy="74" r={r} stroke="var(--m-accent)" strokeWidth="8" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - p)} strokeLinecap="round" />
        </svg>
        <button
          type="button"
          className="m-mic m-mic-abs"
          data-testid="manch-mic"
          style={{ transform: `scale(${1 + Math.min(0.18, level * 2)})` }}
          onPointerDown={(event) => {
            if (!holdMode.current || done.current) return;
            event.preventDefault();
            void begin();
          }}
          onPointerUp={() => {
            if (holdMode.current && on) void finish();
          }}
          onClick={() => {
            if (holdMode.current || done.current) return;
            if (on) void finish();
            else void begin();
          }}
        >
          {on ? tr("Stop") : hold ? tr("Hold") : tr("Tap")}
        </button>
      </div>
      <p className="text-center text-[22px] font-bold" data-testid="manch-clock">{Math.ceil(left)}{tr("s")}</p>
      <div className="m-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <button type="button" className="m-ghost" onClick={() => setHold((value) => !value)}>{hold ? tr("Tap") : tr("Hold")}</button>
        <button type="button" className="m-ghost" onClick={() => setPrep(15)}>{tr("Prep")}</button>
      </div>
      {err ? <p role="alert">{err}</p> : null}
      <button type="button" className="m-link" onClick={() => setShowType((value) => !value)}>{tr("Type the words instead")}</button>
      {showType ? (
        <div className="m-grid">
          <p className="m-muted">{tr("Typed practice, no microphone.")}</p>
          <textarea className="m-type" rows={4} value={typed} onChange={(event) => setTyped(event.target.value)} data-testid="manch-typed" />
          <button type="button" className="m-btn" onClick={scoreTyped}>{tr("Score the typed words")}</button>
        </div>
      ) : null}
    </div>
  );
}

export function Back({ hash, label }: { hash: string; label: string }) {
  return <button type="button" className="m-link" onClick={() => go(hash)}>{label}</button>;
}

export function Consent({ ui, onSave, onScores }: { ui: string; onSave: () => void; onScores: () => void }) {
  const tr = (key: string) => mt(ui, key);
  return (
    <div className="m-card m-grid" data-testid="manch-consent">
      <h2 className="text-[18px] font-bold">{tr("What we keep")}</h2>
      <p>{tr("The audio clip and the scores, on this device only.")}</p>
      <h2 className="text-[18px] font-bold">{tr("Where it stays")}</h2>
      <p>{tr("In this browser: localStorage for scores, IndexedDB for audio and video.")}</p>
      <h2 className="text-[18px] font-bold">{tr("How to delete")}</h2>
      <p>{tr("Settings, then Delete all my Manch data.")}</p>
      <p>{tr("Browser speech recognition may send audio to the browser vendor.")}</p>
      <button type="button" className="m-btn" onClick={onSave}>{tr("Save the recording")}</button>
      <button type="button" className="m-ghost" onClick={onScores}>{tr("Keep scores only")}</button>
    </div>
  );
}

export function CoachCard({ ui, win, fix, next, word }: { ui: string; win: string; fix: string; next: string; word: string }) {
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  return (
    <div className="m-card m-grid" data-testid="manch-coach">
      <p className="m-muted">{tr("Manch measures how you speak, not what you think.")}</p>
      <p><strong>{tr("Win")}</strong> {tr(win)}</p>
      <p><strong>{tr("Fix")}</strong> {tr(fix)}</p>
      <p><strong>{tr("Next rep")}</strong> {tr(next, { word })}</p>
    </div>
  );
}
