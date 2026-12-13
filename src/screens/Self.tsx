import { useEffect, useRef, useState } from "react";
import { ProgressChart } from "../chart";
import { useT } from "../i18n";
import { go } from "../router";
import { tokenizePassage } from "../score/align";
import { synthesize } from "../score/demos";
import { scoreReading } from "../score/diagnose";
import { countFillers } from "../score/filler";
import { SELF_PASSAGES } from "../seed";
import { playDemo, startLive } from "../speech/stt";
import { useStore } from "../store";
import type { Passage, Word } from "../types";
import { ReadAlong } from "../readalong";
import { BigButton, MicRing, Top } from "../ui";

type Aud = NonNullable<Passage["audience"]>;
const WHO: { aud: Aud; label: string }[] = [
  { aud: "adult", label: "Adult learner" },
  { aud: "teen", label: "Grade 6-10" },
  { aud: "college", label: "College" },
  { aud: "pro", label: "Working professional" },
];
const KEY = "padhai-self";
interface Rec { at: string; aud: Aud; passageId: string; wcpm: number; wpm: number; accuracy: number }

const load = (): Rec[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Rec[];
  } catch {
    return [];
  }
};
const day = (d: Date) => d.toLocaleDateString("en-CA");

function streak(rows: Rec[]): number {
  const days = new Set(rows.map((r) => day(new Date(r.at))));
  const d = new Date();
  if (!days.has(day(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(day(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function Self() {
  const { db } = useStore();
  const { t } = useT();
  const [aud, setAud] = useState<Aud | null>(null);
  const [passage, setPassage] = useState<Passage | null>(null);
  const [reading, setReading] = useState(false);
  const [words, setWords] = useState<Word[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [interim, setInterim] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Word[] | null>(null);
  const [hist, setHist] = useState<Rec[]>(load);
  const stop = useRef<() => Promise<Word[]>>(async () => []);
  const finish = useRef<() => void>(() => {});

  function start(demo: boolean) {
    if (!passage) return;
    const bag: Word[] = [];
    const t0 = Date.now();
    let ended = false;
    let timer = 0;
    setWords([]);
    setInterim([]);
    setElapsed(0);
    setErr("");
    setReading(true);
    const end = async () => {
      if (ended) return;
      ended = true;
      window.clearInterval(timer);
      const heard = await stop.current();
      setReading(false);
      const final = heard.length ? heard : bag;
      const s = scoreReading({ passage, words: final, variants: db.variants });
      const wpm = s.spanSec > 0 ? (s.reached / s.spanSec) * 60 : 0;
      const row: Rec = { at: new Date().toISOString(), aud: passage.audience ?? "adult", passageId: passage.id, wcpm: s.wcpm, wpm, accuracy: s.accuracy };
      const next = [...load(), row];
      localStorage.setItem(KEY, JSON.stringify(next));
      setHist(next);
      setDone(final);
    };
    finish.current = () => void end();
    timer = window.setInterval(() => {
      const g = (Date.now() - t0) / 1000;
      setElapsed(g);
      if (g >= 60) void end();
    }, 200);
    if (demo) {
      const p = playDemo(
        synthesize(tokenizePassage(passage.text), "strong"),
        (w) => {
          bag.push(w);
          setWords([...bag]);
        },
        () => void end(),
      );
      stop.current = async () => (p.stop(), []);
      return;
    }
    startLive(passage.lang, (h) => {
      bag.push(...h);
      setWords([...bag]);
    }, `aud-self-${Date.now()}`, (p) => setInterim(p.flatMap((s) => s.split(/\s+/)).filter(Boolean)))
      .then((s) => {
        stop.current = async () => (await s.stop()).words;
        if (ended) void s.stop();
      })
      .catch(() => {
        setErr(t("Microphone is blocked. Tap the lock in the address bar, set Microphone to Allow, then try again. Or turn demo mode on."));
        void end();
      });
  }

  useEffect(() => () => void stop.current(), []);

  const mine = hist.filter((r) => !aud || r.aud === aud);
  const chart = (
    <>
      <ProgressChart points={mine.slice(-8).map((r) => ({ at: r.at, wcpm: r.wcpm, label: "" }))} />
      <p className="text-[18px] font-semibold">{t("Streak")}: {streak(hist)} {t("days")}</p>
    </>
  );

  if (!aud)
    return (
      <main className="min-h-screen">
        <Top title={t("Check my own reading")} onBack={() => go("#/")} />
        <div className="grid gap-3 px-4 py-4">
          <p className="text-[18px]">{t("Who are you?")}</p>
          {WHO.map((w) => (
            <BigButton key={w.aud} tone="paper" onClick={() => setAud(w.aud)}>{t(w.label)}</BigButton>
          ))}
          {hist.length ? chart : null}
        </div>
      </main>
    );

  if (done && passage) {
    const s = scoreReading({ passage, words: done, variants: db.variants });
    const wpm = s.spanSec > 0 ? (s.reached / s.spanSec) * 60 : 0;
    const talk = aud === "college" || aud === "pro";
    const f = countFillers(done.map((w) => w.text), passage.lang);
    const pauses = done.filter((w, i) => i > 0 && w.start - done[i - 1].end > 1.5).length;
    const pace = wpm < 110 ? "Too slow" : wpm > 170 ? "Fast" : wpm > 160 ? "Slightly fast" : "Good pace";
    return (
      <main className="min-h-screen">
        <Top title={passage.title} onBack={() => { setDone(null); setPassage(null); }} />
        <div className="grid gap-3 px-4 py-4" data-testid="self-result">
          {s.unclear ? <p className="text-[22px] font-bold">{t("Unclear audio — retest")}</p> : (
            <>
              <p className="text-[40px] font-bold leading-none">{Math.round(s.wcpm)} <span className="text-[18px]">WCPM</span></p>
              <p className="text-[20px]">{Math.round(wpm)} WPM · {Math.round(s.accuracy * 100)}% {t("accuracy")}</p>
              {talk ? (
                <div className="rounded-[4px] border border-rule bg-white p-3 text-[18px]">
                  {passage.lang === "en" ? <p>{t("Pace")}: <b>{t(pace)}</b></p> : null}
                  <p>{t("Filler words")}: <b>{f.count}</b>{f.count ? ` (${[...new Set(f.list)].join(", ")})` : ""}</p>
                  <p>{t("Long pauses")} (&gt;1.5s): <b>{pauses}</b></p>
                </div>
              ) : null}
            </>
          )}
          {chart}
          <BigButton onClick={() => setDone(null)}>{t("Try again")}</BigButton>
        </div>
      </main>
    );
  }

  if (passage && reading)
    return (
      <main className="flex h-[100dvh] flex-col px-4 pb-3 pt-4">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ReadAlong text={passage.text} lang={passage.lang} words={words} interim={interim} variants={db.variants} />
        </div>
        <div className="flex shrink-0 justify-center pt-2">
          <MicRing elapsed={elapsed} total={60} running onPress={() => finish.current()} />
        </div>
        {err ? <p className="text-center text-[18px]">{err}</p> : null}
      </main>
    );

  if (passage)
    return (
      <main className="min-h-screen">
        <Top title={passage.title} onBack={() => setPassage(null)} />
        <div className="grid gap-3 px-4 py-4">
          <p className="text-[22px] leading-snug" lang={passage.lang}>{passage.text}</p>
          <BigButton onClick={() => start(false)}>{t("Start reading")}</BigButton>
          {db.demoMode ? <BigButton tone="paper" onClick={() => start(true)}>{t("Demo reading")}</BigButton> : null}
          {err ? <p className="text-[18px]">{err}</p> : null}
        </div>
      </main>
    );

  return (
    <main className="min-h-screen">
      <Top title={WHO.find((w) => w.aud === aud)?.label ?? ""} onBack={() => setAud(null)} />
      <div className="grid gap-3 px-4 py-4">
        {SELF_PASSAGES.filter((p) => p.audience === aud).map((p) => (
          <BigButton key={p.id} tone="paper" onClick={() => setPassage(p)}>
            <span lang={p.lang}>{p.title}</span>
          </BigButton>
        ))}
      </div>
    </main>
  );
}
