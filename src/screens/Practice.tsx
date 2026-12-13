import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { go, queryOf } from "../router";
import { tokenizePassage } from "../score/align";
import { demoFrames, synthesize, type DemoKind } from "../score/demos";
import { isFunctionWord, scoreReading, toAttempt } from "../score/diagnose";
import { fold, wordsMatch } from "../score/normalize";
import { syllables } from "../score/syllables";
import { findPassage } from "../seed";
import { listenOnce, playDemo, startLive } from "../speech/stt";
import { speak, speakWithGaps } from "../speech/tts";
import { addAttempt, addPractice, latestCheck } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import type { Diagnosis, Passage, Student, Word } from "../types";
import { DIAGNOSIS_NAME } from "../types";
import { PrintSheets } from "./PrintSheets";
import { BigButton, Plant, ReadingPane, Stars, Top, starCount } from "../ui";

const MODES: Diagnosis[] = ["decoding", "speed", "phrasing", "comprehension"];
const Vocab = lazy(() => import("./Vocab").then((m) => ({ default: m.Vocab })));

export function Practice({ id }: { id?: string }) {
  const { db } = useStore();
  const { t } = useT();
  if (!id && queryOf(location.hash).get("print") === "1") return <PrintSheets />;
  if (!id) {
    return (
      <main>
        <Top title="Practice" onBack={() => go("#/class")} />
        <div className="grid gap-2 pl-14 pr-4 py-4">
          <BigButton testId="print-sheets" onClick={() => go("#/practice?print=1")}>
            {t("Print sheets")}
          </BigButton>
          {db.students.map((student) => (
            <BigButton key={student.id} tone="paper" onClick={() => go(`#/practice/${student.id}`)}>
              <span lang={student.lang}>{student.name}</span>
            </BigButton>
          ))}
        </div>
      </main>
    );
  }
  const student = db.students.find((item) => item.id === id);
  if (!student) return null;
  return <PracticeFor student={student} />;
}

function PracticeFor({ student }: { student: Student }) {
  const { db } = useStore();
  const { t } = useT();
  const child = queryOf(location.hash).get("child") === "1";
  const latest = latestCheck(db, student.id);
  const passage =
    db.passages.find((item) => item.id === latest?.passageId) ?? findPassage(db.passages, student.lang, "story");
  const initial = (queryOf(location.hash).get("mode") as Diagnosis | null) ?? latest?.diagnosis ?? "decoding";
  const [mode, setMode] = useState<Diagnosis>(MODES.includes(initial) ? initial : "decoding");
  const [wordsOn, setWordsOn] = useState(false);
  const poem = db.passages.find((item) => item.lang === student.lang && item.genre === "poem" && !item.practice);
  const drills = drillWords(student, passage, latest?.alignment ?? [], latest?.practiceWord ?? "");

  return (
    <main data-testid="practice">
      <Top title={child ? student.name : "Practice"} onBack={() => go(child ? `#/home/${student.id}` : `#/student/${student.id}`)} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <div className="grid grid-cols-2 gap-2">
          {MODES.map((item) => (
            <button
              key={item}
              type="button"
              className={`tap rounded-[10px] border-[1.5px] px-2 text-[16px] font-semibold ${mode === item ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`}
              onClick={() => setMode(item)}
            >
              {t(DIAGNOSIS_NAME[item])}
            </button>
          ))}
        </div>
        {mode === "decoding" ? <Decoding words={drills} student={student} demo={db.demoMode} /> : null}
        {mode === "speed" ? <Fluency passage={passage} student={student} demo={db.demoMode} variants={db.variants} /> : null}
        <BigButton tone="paper" onClick={() => setWordsOn(true)}>{t("Word practice")}</BigButton>
        <BigButton tone="paper" onClick={() => go(`#/prep?student=${student.id}`)}>{t("Exam practice")}</BigButton>
        {wordsOn ? <Suspense fallback={<p className="text-[18px]">…</p>}><Vocab studentId={student.id} onDone={() => setWordsOn(false)} /></Suspense> : null}
        {mode === "phrasing" ? <Echo passage={poem ?? passage} student={student} demo={db.demoMode} variants={db.variants} teacher={!child} /> : null}
        {mode === "comprehension" ? <Understand student={student} demo={db.demoMode} /> : null}
      </div>
    </main>
  );
}

function drillWords(
  student: Student,
  passage: Passage,
  alignment: { word: string; status: string }[],
  practiceWord: string,
): string[] {
  const missed = alignment.filter((token) => token.status === "substituted" || token.status === "skipped").map((token) => token.word);
  const sounds = student.problemSounds.flatMap((pair) => pair.split("/")).map((part) => part.trim()).filter(Boolean);
  const tagged = tokenizePassage(passage.text)
    .map((token) => token.word)
    .filter((word) => sounds.some((sound) => word.includes(sound) || fold(word).includes(fold(sound))));
  const words = [...new Set([...missed, ...tagged, practiceWord].filter((word) => word && !isFunctionWord(word)))].slice(0, 6);
  return words.length
    ? words
    : tokenizePassage(passage.text)
        .map((token) => token.word)
        .filter((word) => !isFunctionWord(word))
        .slice(0, 3);
}

function Decoding({ words, student, demo }: { words: string[]; student: Student; demo: boolean }) {
  const { t } = useT();
  const { update } = useStore();
  const [index, setIndex] = useState(0);
  const [line, setLine] = useState("");
  const lang = student.lang;
  const word = words[index];
  if (!word) return <p className="text-[22px] font-semibold">{t("That set is done.")}</p>;
  const parts = syllables(word, lang);
  return (
    <section className="grid gap-3" data-testid="decoding">
      <p className="text-center text-[40px] font-bold" lang={lang}>
        {word}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {parts.map((part) => (
          <button key={part} type="button" className="tap rounded-[10px] bg-indigo px-4 text-[22px] font-semibold text-chalk" onClick={() => void speak(part, lang)}>
            {part}
          </button>
        ))}
      </div>
      <BigButton tone="paper" onClick={() => void speak(word, lang)}>
        Hear the word
      </BigButton>
      <BigButton
        onClick={() => {
          if (demo) {
            setLine("I heard you.");
            update((current) =>
              addPractice(current, {
                id: `plog-${student.id}-${Date.now()}`,
                studentId: student.id,
                at: new Date().toISOString(),
                mode: "decoding",
                summary: `Said ${word}`,
              }),
            );
            return;
          }
          void listenOnce(lang, 4000).then((answer) => {
            const heard = wordsMatch(answer, word);
            setLine(heard ? "I heard you." : "Once more, nice and slow.");
            if (!heard) return;
            update((current) =>
              addPractice(current, {
                id: `plog-${student.id}-${Date.now()}`,
                studentId: student.id,
                at: new Date().toISOString(),
                mode: "decoding",
                summary: `Said ${word}`,
              }),
            );
          });
        }}
      >
        Say it back
      </BigButton>
      {line ? (
        <p className="text-center text-[22px] font-semibold text-leaf" lang={lang}>
          {line}
        </p>
      ) : null}
      {line ? (
        <BigButton
          tone="paper"
          onClick={() => {
            setLine("");
            setIndex((current) => current + 1);
          }}
        >
          Next word
        </BigButton>
      ) : null}
    </section>
  );
}

function Fluency({
  passage,
  student,
  demo,
  variants,
}: {
  passage: Passage;
  student: Student;
  demo: boolean;
  variants: { from: string; to: string }[];
}) {
  const { t } = useT();
  const { update } = useStore();
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [liveWords, setLiveWords] = useState<Word[]>([]);
  const scoresRef = useRef<number[]>([]);
  const playerRef = useRef<{ stop: () => void } | null>(null);
  const kinds: DemoKind[] = ["word", "stops", "strong"];
  const done = scores.length >= 3;

  useEffect(() => () => playerRef.current?.stop(), []);

  function finish(words: Word[]) {
    const score = scoreReading({ passage, words, variants });
    const wcpm = Math.round(score.wcpm);
    scoresRef.current = [...scoresRef.current, wcpm];
    setScores(scoresRef.current);
    setRound(scoresRef.current.length);
    setBusy(false);
    void speak(`${wcpm}`, student.lang);
    if (scoresRef.current.length < 3) return;
    const saved = {
      ...toAttempt(score, {
        id: `prac-${student.id}-${Date.now()}`,
        studentId: student.id,
        passageId: passage.id,
        at: new Date().toISOString(),
        words,
        demo: demo ? "practice" : undefined,
      }),
      source: "practice" as const,
    };
    update((current) =>
      addPractice(addAttempt(current, saved), {
        id: `plog-${student.id}-${Date.now()}`,
        studentId: student.id,
        at: saved.at,
        mode: "speed",
        summary: `${wcpm} words a minute`,
        wcpm,
        correctWords: score.correctWords,
      }),
    );
  }

  function playScript(script: Word[]) {
    const heard: Word[] = [];
    setLiveWords([]);
    playerRef.current?.stop();
    playerRef.current = playDemo(
      script,
      (word) => {
        heard.push(word);
        setLiveWords([...heard]);
      },
      () => finish(heard),
      2,
    );
  }

  return (
    <section className="grid gap-3" data-testid="fluency">
      <Plant stage={scores.length} />
      <p className="text-center text-[22px] font-semibold">{scores.length ? `${scores[scores.length - 1]} words a minute` : "Read it three times"}</p>
      {busy ? <ReadingPane text={passage.text} lang={student.lang} words={liveWords} variants={variants} /> : null}
      {done ? <p className="text-center text-[20px]">{t("Three reads. The plant is up.")}</p> : null}
      {!done ? (
        <BigButton
          onClick={() => {
            if (busy) return;
            setBusy(true);
            if (!demo) {
              void listenOnce(student.lang, 20000).then((answer) => {
                const pieces = answer.split(/\s+/).filter(Boolean);
                finish(pieces.map((text, index) => ({ text, start: index * 0.4, end: index * 0.4 + 0.3, confidence: 0.85 })));
              });
              return;
            }
            playScript(synthesize(tokenizePassage(passage.text), kinds[round] ?? "strong"));
          }}
        >
          {busy ? "Listening…" : `Read ${round + 1}`}
        </BigButton>
      ) : null}
    </section>
  );
}

function pitchLine(frames: { f0: number | null }[]): number[] {
  const hz = frames.flatMap((frame) => (frame.f0 ? [frame.f0] : []));
  if (hz.length < 2) return [];
  const mid = hz[Math.floor(hz.length / 2)] || 1;
  const step = Math.max(1, Math.ceil(hz.length / 24));
  return hz.filter((_, index) => index % step === 0).map((value) => 12 * Math.log2(value / mid));
}

function Echo({
  passage,
  student,
  demo,
  variants,
  teacher,
}: {
  passage: Passage;
  student: Student;
  demo: boolean;
  variants: { from: string; to: string }[];
  teacher: boolean;
}) {
  const { t } = useT();
  const { update } = useStore();
  const sentences = sentenceTexts(passage.text);
  const [index, setIndex] = useState(0);
  const [stopLit, setStopLit] = useState(false);
  const [yieldLit, setYieldLit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<{ model: number[]; child: number[]; close: boolean; distance: number } | null>(null);
  const playerRef = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => playerRef.current?.stop(), []);
  const sentence = sentences[index];
  if (!sentence) return <p className="text-[22px]">{t("Those sentences are done.")}</p>;

  function grade(words: Word[], frames?: { f0: number | null }[]) {
    const model = pitchLine(demoFrames(synthesize(tokenizePassage(sentence), "strong"), "strong"));
    const childLine = pitchLine(frames ?? demoFrames(words, "strong"));
    const n = Math.min(model.length, childLine.length);
    const distance = n ? model.slice(0, n).reduce((sum, value, index) => sum + Math.abs(value - childLine[index]), 0) / n : 9;
    setLines({ model, child: childLine, close: distance < 3, distance });
    const mini: Passage = { ...passage, text: sentence, questions: [] };
    const score = scoreReading({ passage: mini, words, variants });
    const stopped = score.alignment.some((token) => token.punct && token.punct !== "," && token.pauseHit === true);
    const yielded = score.alignment.some((token) => token.punct === "," && token.pauseHit === true);
    setStopLit(stopped);
    setYieldLit(yielded);
    setBusy(false);
    if (!stopped && !yielded) return;
    update((current) =>
      addPractice(current, {
        id: `plog-${student.id}-${Date.now()}`,
        studentId: student.id,
        at: new Date().toISOString(),
        mode: "phrasing",
        summary: yielded ? "Paused at the comma and the stop" : "Paused at the stop",
      }),
    );
  }

  function playTurn() {
    setBusy(true);
    setStopLit(false);
    setYieldLit(false);
    const script = synthesize(tokenizePassage(sentence), "strong");
    const heard: Word[] = [];
    playerRef.current?.stop();
    playerRef.current = playDemo(
      script,
      (word) => heard.push(word),
      () => grade(heard),
      2,
    );
  }

  return (
    <section className="grid gap-3" data-testid="echo">
      <p className="text-[26px] font-bold leading-snug" lang={student.lang}>
        {sentence}
      </p>
      {lines ? (
        <div>
          <svg viewBox="0 0 280 44" className="w-full" aria-hidden>
            <polyline fill="none" stroke="#1f2f8f" strokeWidth="2" points={lines.model.map((value, index) => `${(index / Math.max(1, lines.model.length - 1)) * 280},${22 - value}`).join(" ")} />
            <polyline fill="none" stroke="#c8323a" strokeWidth="2" points={lines.child.map((value, index) => `${(index / Math.max(1, lines.child.length - 1)) * 280},${22 - value}`).join(" ")} />
          </svg>
          <p className="text-[18px] font-semibold">{teacher ? lines.distance.toFixed(1) : lines.close ? t("Closer") : t("Try again")}</p>
        </div>
      ) : null}
      <div className="flex justify-center gap-8">
        <Sign label="Stop" lit={stopLit} />
        <Sign label="Yield" lit={yieldLit} />
      </div>
      <BigButton
        tone="paper"
        onClick={() => {
          const parts = expressionParts(sentence);
          void speakWithGaps(parts, student.lang);
        }}
      >
        Hear it with expression
      </BigButton>
      <BigButton
        onClick={() => {
          if (busy) return;
          if (demo) {
            playTurn();
            return;
          }
          setBusy(true);
          void startLive(student.lang, () => {}, `echo-${student.id}-${Date.now()}`).then((session) => {
            window.setTimeout(() => {
              void session.stop().then((result) => grade(result.words, result.frames));
            }, 4000);
          });
        }}
      >
        {busy ? "Listening…" : "Your turn"}
      </BigButton>
      {(stopLit || yieldLit) && index < sentences.length - 1 ? (
        <BigButton
          tone="paper"
          onClick={() => {
            setStopLit(false);
            setYieldLit(false);
            setIndex((current) => current + 1);
          }}
        >
          Next sentence
        </BigButton>
      ) : null}
    </section>
  );
}

function Understand({ student, demo }: { student: Student; demo: boolean }) {
  const { t } = useT();
  const { db, update } = useStore();
  const items = db.passages.filter((item) => item.practice && item.lang === student.lang);
  const [index, setIndex] = useState(0);
  const [ratio, setRatio] = useState<number | null>(null);
  const item = items[index];
  if (!item) return <p className="text-[20px]">{t("No short passages yet.")}</p>;
  const question = item.questions?.[0];
  return (
    <section className="grid gap-3" data-testid="understand">
      <p className="text-[24px] font-bold leading-snug" lang={student.lang}>
        {item.text}
      </p>
      <BigButton tone="paper" onClick={() => void speak(`${item.text} ${question?.prompt ?? ""}`, student.lang)}>
        Hear the passage
      </BigButton>
      <p className="text-[22px] leading-snug" lang={student.lang}>
        {question?.prompt}
      </p>
      {ratio !== null ? <Stars count={starCount(ratio)} /> : null}
      <BigButton
        onClick={() => {
          const keyword = question?.keywords[0] ?? "";
          const save = (ratioNow: number) => {
            setRatio(ratioNow);
            update((current) =>
              addPractice(current, {
                id: `plog-${student.id}-${Date.now()}`,
                studentId: student.id,
                at: new Date().toISOString(),
                mode: "comprehension",
                summary: ratioNow >= 0.5 ? "Answered the question" : "Heard the question",
              }),
            );
          };
          if (demo) {
            const score = scoreReading({ passage: item, words: synthesize(tokenizePassage(item.text), "strong"), answers: [keyword], variants: db.variants });
            save(score.comprehension ?? 1);
            return;
          }
          void listenOnce(student.lang, 6000).then((answer) => {
            const score = scoreReading({
              passage: item,
              words: synthesize(tokenizePassage(item.text), "strong"),
              answers: [answer],
              variants: db.variants,
            });
            save(score.comprehension ?? 0);
          });
        }}
      >
        Answer aloud
      </BigButton>
      {ratio !== null && index < items.length - 1 ? (
        <BigButton
          tone="paper"
          onClick={() => {
            setRatio(null);
            setIndex((current) => current + 1);
          }}
        >
          Next passage
        </BigButton>
      ) : null}
    </section>
  );
}

function sentenceTexts(text: string): string[] {
  const tokens = tokenizePassage(text);
  const lines: string[] = [];
  let current: string[] = [];
  for (const token of tokens) {
    current.push(`${token.word}${token.punct}`);
    if (token.punct === "." || token.punct === "?" || token.punct === "!") {
      lines.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) lines.push(current.join(" "));
  return lines;
}

function expressionParts(sentence: string): { text: string; gap: number }[] {
  const bits = sentence.split(/([,])|([.?!])/).filter((bit) => bit && bit.trim());
  const parts: { text: string; gap: number }[] = [];
  let chunk = "";
  for (const bit of bits) {
    if (bit === ",") {
      parts.push({ text: `${chunk},`, gap: 280 });
      chunk = "";
    } else if (bit === "." || bit === "?" || bit === "!") {
      parts.push({ text: `${chunk}${bit}`, gap: 550 });
      chunk = "";
    } else chunk = `${chunk} ${bit}`.trim();
  }
  if (chunk) parts.push({ text: chunk, gap: 0 });
  return parts.length ? parts : [{ text: sentence, gap: 0 }];
}

function Sign({ label, lit }: { label: string; lit: boolean }) {
  const stop = label === "Stop";
  return (
    <div className="grid justify-items-center gap-1" data-testid={stop ? "stop-sign" : "yield-sign"}>
      <span
        className={`grid h-16 w-16 place-items-center text-[14px] font-bold text-chalk ${stop ? "rounded-sm" : ""}`}
        style={{
          background: lit ? (stop ? "#9B2335" : "#E39B00") : "#E7D7A1",
          color: lit ? (stop ? "#F4EFE4" : "#1C1408") : "#1C1408",
          clipPath: stop ? "polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%)" : "polygon(50% 0, 100% 100%, 0 100%)",
        }}
      >
        {lit ? "" : ""}
      </span>
      <span className="text-[16px] font-semibold">{label}</span>
    </div>
  );
}
