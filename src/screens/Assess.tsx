import { useEffect, useRef, useState } from "react";
import { expressionLine, instruct, nudge, parentStats, praise, unclearSpeech } from "../copy";
import { consentLine } from "../score/national";
import { go, queryOf } from "../router";
import { tokenizePassage } from "../score/align";
import { CommandBar } from "../commandbar";
import { bulkHash, bulkNext, bulkProgress } from "../score/bulk";
import { dayHash, pickToday } from "../score/pick";
import { dayKey } from "../score/habit";
import { visitedToday } from "../score/classview";
import { parseCommand } from "../score/commands";
import { commandRoute } from "../score/dispatch";
import { demoFrames, synthesize, type DemoKind } from "../score/demos";
import { ASER_LEVELS, aserLevel, gradeTarget } from "../score/aser";
import { scoreProsody } from "../score/prosody";
import { freshCards } from "../score/words";
import { scoreReading, toAttempt } from "../score/diagnose";
import { calibrationFor } from "../score/calibration";
import { LOUD_RMS, sampleNoise, type EarFrame } from "../speech/capture";
import { indianEngineConfigured, listenOnce, playDemo, startLive } from "../speech/stt";
import { retellScore } from "../score/retell";
import { speak } from "../speech/tts";
import { addAttempt } from "../storage";
import { addStrings, useT } from "../i18n";
import { useStore } from "../store";
import type { Attempt, Diagnosis, Level, Passage, Student, Word } from "../types";
import { BENCHMARK, LEVEL_NAME, listenSeconds } from "../types";
import { ReadAlong } from "../readalong";
import { READ_LANGS } from "../langs";
import { BigButton, MicRing, SpeakerButton, Stars, Top, WisprField, starCount } from "../ui";

const DEMOS: { id: DemoKind; label: string; note: string }[] = [
  { id: "strong", label: "Strong reader", note: "Phrases, pauses, rising questions" },
  { id: "word", label: "Word by word", note: "Long gaps, a nudge to keep going" },
  { id: "flat", label: "Skips the stops", note: "Reads straight through punctuation" },
  { id: "noisy", label: "Noisy room", note: "Too loud, then unclear audio" },
];

type Step = "command" | "handoff" | "pick" | "noise" | "read" | "question" | "retell" | "child";

function bestSkill(attempt: Attempt, level: Level): Diagnosis {
  const punct = attempt.punctuation.total ? attempt.punctuation.hit / attempt.punctuation.total : 1;
  const rows: [Diagnosis, number][] = [
    ["phrasing", punct],
    ["decoding", attempt.accuracy],
    ["speed", Math.min(1, attempt.wcpm / BENCHMARK[level])],
  ];
  if (attempt.comprehension !== null) rows.push(["comprehension", attempt.comprehension]);
  rows.sort((a, b) => b[1] - a[1]);
  return rows[0][0];
}

function cheer() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate?.(50); } catch { /* no vibrate */ }
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 660;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch { /* audio blocked */ }
}

function liveBrowser(): boolean {
  const ua = navigator.userAgent;
  if (/OPR\//.test(ua)) return false;
  return /Edg\//.test(ua) || /Chrome\//.test(ua);
}

export function Assess() {
  const { db, update } = useStore();
  const { t } = useT();
  const homeId = queryOf(location.hash).get("home");
  const homeStudent = db.students.find((student) => student.id === homeId) ?? null;
  const chosen = homeStudent ?? db.students.find((student) => student.id === queryOf(location.hash).get("student")) ?? null;
  const bulkIndex = queryOf(location.hash).get("bulk") === "1" ? Number(queryOf(location.hash).get("i") ?? 0) : -1;
  const bulk = bulkIndex >= 0;
  const dayOn = queryOf(location.hash).get("day") === "1";
  const dayIndex = dayOn ? Number(queryOf(location.hash).get("i") ?? 0) : -1;
  const five = dayOn ? pickToday(db, dayKey()) : [];
  useEffect(() => {
    if (dayOn) void import("../strings/day").then((m) => addStrings(m.default));
  }, [dayOn]);
  const [step, setStep] = useState<Step>(dayOn ? "handoff" : chosen ? (db.demoMode && !bulk ? "pick" : "noise") : "command");
  const [text, setText] = useState("");
  const [demo, setDemo] = useState<DemoKind | "live">(db.demoMode ? "strong" : "live");
  const [pickedStudent, setPickedStudent] = useState<string | null>(chosen?.id ?? null);
  const asked = chosen ? db.passages.find((item) => item.id === queryOf(location.hash).get("passage") && item.lang === chosen.lang) : undefined;
  const [pickedLevel, setPickedLevel] = useState<Level | null>(asked?.level ?? (chosen ? "story" : null));
  const [passageId, setPassageId] = useState<string | null>(asked?.id ?? null);
  const [noiseBad, setNoiseBad] = useState(false);
  const [micError, setMicError] = useState("");
  const [words, setWords] = useState<Word[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [interim, setInterim] = useState<string[]>([]);
  const [nudgeOn, setNudgeOn] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [heardAnswer, setHeardAnswer] = useState("");
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [savedAudio, setSavedAudio] = useState<string | undefined>();
  const [noiseTry, setNoiseTry] = useState(0);
  const [soft, setSoft] = useState(false);
  const [cheerOn, setCheerOn] = useState(false);
  const finishRef = useRef<() => void>(() => {});
  const pending = useRef<ReturnType<typeof scoreReading> | null>(null);
  const bag = useRef({
    words: [] as Word[],
    answers: [] as string[],
    finished: false,
    nudged: false,
    lastWord: 0,
    started: 0,
    stopDemo: () => {},
    stopLive: null as null | (() => Promise<{ words: Word[]; audioId?: string; frames: EarFrame[] }>),
    level: null as null | (() => number),
    frames: [] as EarFrame[],
    floor: 0.001,
    soft: 0,
  });

  const parsed = parseCommand(text, db.students);
  const student =
    db.students.find((item) => item.id === (pickedStudent ?? parsed.students[0]?.id)) ?? homeStudent;
  const level = pickedLevel ?? parsed.level;
  const pool =
    student && level
      ? db.passages.filter((item) => item.lang === student.lang && item.level === level && !item.practice)
      : [];
  const graded = db.meta?.grade && level === "story" ? pool.filter((item) => item.grade === db.meta?.grade) : [];
  const choices = graded.length ? graded : pool;
  const passage = choices.find((item) => item.id === passageId) ?? choices[0];

  const absentToday = new Set(db.students.filter((s) => visitedToday(db.absences, s.id)).map((s) => s.id));
  function nextInBulk() {
    const n = bulkNext(db.students, absentToday, bulkIndex);
    go(n < 0 ? "#/class" : bulkHash(db.students, n));
  }
  function nextInDay() {
    const n = dayIndex + 1;
    go(n >= five.length ? "#/class" : dayHash(five, n));
  }
  const progress = bulk ? bulkProgress(db.students, absentToday, bulkIndex) : dayOn ? { done: dayIndex, total: five.length } : null;

  function begin(nextStudent: Student, nextLevel: Level) {
    setPickedStudent(nextStudent.id);
    setPickedLevel(nextLevel);
    setNoiseBad(false);
    setMicError("");
    setStep(db.demoMode ? "pick" : "noise");
  }

  useEffect(() => {
    if (step !== "noise") return;
    if (db.demoMode && demo !== "live") {
      if (demo === "noisy") {
        setNoiseBad(true);
        return;
      }
      const timer = window.setTimeout(() => setStep("read"), 1200);
      return () => window.clearTimeout(timer);
    }
    let alive = true;
    sampleNoise(2000)
      .then((levelNow) => {
        if (!alive) return;
        bag.current.floor = levelNow;
        if (levelNow >= LOUD_RMS) setNoiseBad(true);
        else setStep("read");
      })
      .catch(() => {
        if (alive) setMicError(t("Microphone is blocked. Tap the lock in the address bar, set Microphone to Allow, then try again. Or turn demo mode on."));
      });
    return () => {
      alive = false;
    };
  }, [step, demo, db.demoMode, noiseTry]);

  useEffect(() => {
    if (step !== "read" || !passage || !student) return;
    const tokens = tokenizePassage(passage.text);
    const variants = db.variants;
    const lang = student.lang;
    const accepted = calibrationFor(db, lang).accepted;
    const useDemo = db.demoMode && demo !== "live";
    bag.current.words = [];
    bag.current.finished = false;
    bag.current.nudged = false;
    bag.current.lastWord = Date.now();
    bag.current.started = Date.now();
    bag.current.frames = [];
    bag.current.soft = 0;
    bag.current.level = null;
    setSoft(false);
    setWords([]);
    setInterim([]);
    setElapsed(0);
    setNudgeOn(false);
    let alive = true;

    const finish = async () => {
      if (!alive || bag.current.finished) return;
      bag.current.finished = true;
      bag.current.stopDemo();
      const live = bag.current.stopLive;
      bag.current.stopLive = null;
      let heard = bag.current.words;
      let audioId: string | undefined;
      let frames: EarFrame[] = [];
      if (live) {
        try {
          const result = await live();
          if (result.words.length) heard = result.words;
          audioId = result.audioId;
          frames = result.frames ?? [];
        } catch {
          /* keep whatever the demo or browser already heard */
        }
      }
      if (!frames.length && useDemo) frames = demoFrames(heard, demo as DemoKind);
      bag.current.frames = frames;
      if (!alive) return;
      setWords(heard);
      setSavedAudio(audioId);
      bag.current.words = heard;
      const preview = scoreReading({ passage, words: heard, variants, accepted });
      const ask = !preview.unclear && (passage.questions?.length ?? 0) > 0 && passage.level !== "letters" && passage.level !== "words";
      if (!ask) commit(preview, heard, audioId);
      else {
        bag.current.answers = [];
        setQIndex(0);
        setHeardAnswer("");
        setStep("question");
      }
    };

    finishRef.current = () => {
      void finish();
    };

    const limit = listenSeconds(passage.level);
    const tick = window.setInterval(() => {
      const now = Date.now();
      const gone = (now - bag.current.started) / 1000;
      setElapsed(gone);
      const silent = (now - bag.current.lastWord) / 1000;
      if (!useDemo && bag.current.level) {
        const loud = bag.current.level();
        if (loud < Math.max(bag.current.floor, 0.02)) {
          bag.current.soft += 0.2;
          if (bag.current.soft >= 3) setSoft(true);
        } else {
          bag.current.soft = 0;
          setSoft(false);
        }
      }
      if (gone >= limit || (bag.current.words.length > 0 && silent >= 8)) void finish();
      else if (bag.current.words.length > 0 && silent >= 5 && !bag.current.nudged) {
        bag.current.nudged = true;
        setNudgeOn(true);
        void speak(nudge(lang), lang);
      }
    }, 200);

    void (async () => {
      await speak(instruct(lang, passage.level), lang);
      if (!alive || bag.current.finished) return;
      bag.current.lastWord = Date.now();
      bag.current.started = Date.now();
      if (useDemo) {
        const script = synthesize(tokens, demo as DemoKind);
        const player = playDemo(
          script,
          (word) => {
            bag.current.words.push(word);
            bag.current.lastWord = Date.now();
            setWords([...bag.current.words]);
            const aligned = scoreReading({
              passage,
              words: bag.current.words,
              variants,
              accepted,
            }).alignment;
            if (aligned.length > 0 && aligned.every((token) => token.status !== "unread")) void finish();
          },
          () => void finish(),
        );
        bag.current.stopDemo = () => player.stop();
        return;
      }
      try {
        const session = await startLive(lang, (heard) => {
          bag.current.words.push(...heard);
          bag.current.lastWord = Date.now();
          setWords([...bag.current.words]);
        }, `aud-${student.id}-${Date.now()}`, (p) => alive && setInterim(p.flatMap((s) => s.split(/\s+/)).filter(Boolean)));
        if (!alive || bag.current.finished) {
          await session.stop();
          return;
        }
        bag.current.stopLive = session.stop;
        bag.current.level = session.level;
      } catch {
        if (alive) setMicError(t("Microphone is blocked. Tap the lock in the address bar, set Microphone to Allow, then try again. Or turn demo mode on."));
      }
    })();

    return () => {
      alive = false;
      window.clearInterval(tick);
      bag.current.stopDemo();
      if (!bag.current.finished) void bag.current.stopLive?.();
    };
    // The reading session is armed once, when the step becomes "read".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function commit(score: ReturnType<typeof scoreReading>, heard: Word[], audioId?: string, retell?: number) {
    if (!student || !passage) return;
    const saved = toAttempt(score, {
      id: `att-${student.id}-${Date.now()}`,
      studentId: student.id,
      passageId: passage.id,
      at: new Date().toISOString(),
      words: heard,
      demo: demo === "live" ? undefined : demo,
      audioId,
    });
    if (retell !== undefined) saved.retell = retell;
    const grade = passage.grade ?? db.meta?.grade ?? 1;
    const target = gradeTarget(grade, student.lang);
    saved.prosody = scoreProsody({
      frames: bag.current.frames,
      tokens: score.alignment,
      wcpm: score.wcpm,
      targetWcpm: target.wcpm,
      pauseRatio: score.punctuation.total ? score.punctuation.hit / score.punctuation.total : 1,
      hesitations: score.hesitations,
      noiseRms: bag.current.floor || 0.001,
    });
    const prev = db.attempts.filter((item) => item.studentId === student.id && item.source !== "practice" && !item.unclear).sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
    const up = !!prev && ASER_LEVELS.indexOf(aserLevel(saved.levelAssigned, saved.accuracy)) > ASER_LEVELS.indexOf(aserLevel(prev.levelAssigned, prev.accuracy));
    setCheerOn(up);
    if (up) cheer();
    update((current) => {
      const next = addAttempt(current, saved);
      const extra = freshCards(student, next, new Date().toISOString());
      return extra.length ? { ...next, cards: [...(next.cards ?? []), ...extra] } : next;
    });
    setAttempt(saved);
    setStep("child");
  }

  function acceptAnswer(answer: string) {
    if (!passage || !student) return;
    const next = [...bag.current.answers, answer];
    bag.current.answers = next;
    setHeardAnswer(answer);
    const total = passage.questions?.length ?? 0;
    if (next.length < total) {
      setQIndex(next.length);
      return;
    }
    const score = scoreReading({
      passage,
      words: bag.current.words,
      answers: next,
      variants: db.variants,
      accepted: calibrationFor(db, student.lang).accepted,
    });
    if (passage.level === "paragraph" || passage.level === "story") {
      pending.current = score;
      setHeardAnswer("");
      setStep("retell");
      return;
    }
    commit(score, bag.current.words, savedAudio);
  }

  function acceptRetell(text: string) {
    if (!passage || !pending.current) return;
    setHeardAnswer(text);
    commit(pending.current, bag.current.words, savedAudio, retellScore(text, passage));
  }

  useEffect(() => {
    if (step !== "retell" || !passage || !student) return;
    void speak(t("Now tell the story in your own words."), student.lang);
    if (!(db.demoMode && demo !== "live")) return;
    const timer = window.setTimeout(() => acceptRetell(demo === "noisy" ? "hmm" : passage.text), 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (step !== "question" || !passage || !student) return;
    const question = passage.questions?.[qIndex];
    if (!question) return;
    let alive = true;
    void speak(question.prompt, student.lang);
    if (!(db.demoMode && demo !== "live")) return () => {
      alive = false;
    };
    const answer = demo === "noisy" ? "hmm" : question.keywords[0] ?? "";
    const timer = window.setTimeout(() => {
      if (alive) acceptAnswer(answer);
    }, 1500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // acceptAnswer is recreated each render; the timer should follow the question index only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, qIndex]);

  useEffect(() => {
    if (step !== "child" || !attempt || !student) return;
    if (attempt.unclear) {
      void speak(unclearSpeech(student.lang), student.lang);
      return;
    }
    if (homeStudent) {
      const stats = parentStats(student, db.attempts);
      void speak(stats.text, student.lang);
      return;
    }
    const line = praise(student.lang, bestSkill(attempt, passage?.level ?? "story"), attempt.practiceWord);
    void speak(line, student.lang);
  }, [step, attempt, student, homeStudent, db.attempts, passage?.level]);

  // Bulk mode: move on to the next child a few seconds after a good result is saved.
  useEffect(() => {
    if (dayOn || !bulk || step !== "child" || !attempt || attempt.unclear) return;
    const timer = window.setTimeout(nextInBulk, 9000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulk, step, attempt]);

  if (db.meta?.locked) {
    return (
      <main className="p-4 pl-14" data-testid="class-locked">
        <p className="text-[22px] font-semibold">This class is locked on the shared phone.</p>
        <p className="mt-2 text-[18px]">Ask the head teacher for today's guest PIN, then open the admin desk.</p>
        <button type="button" className="tap mt-4 rounded-[10px] bg-indigo px-4 text-[18px] font-semibold text-chalk" onClick={() => go("#/adopt")}>Admin desk</button>
      </main>
    );
  }
  if (!db.demoMode && !db.meta?.consentAt) {
    const medium = db.meta?.medium ?? db.meta?.readLang ?? "en";
    return (
      <main className="p-4 pl-14" data-testid="consent-gate">
        <p className="text-[22px] font-semibold">Before the microphone</p>
        <p className="mt-2 text-[18px]">{consentLine("en")}</p>
        {medium !== "en" ? <p className="mt-2 text-[18px]">{consentLine(medium)}</p> : null}
        <button
          type="button"
          className="tap mt-4 rounded-[10px] bg-indigo px-4 text-[18px] font-semibold text-chalk"
          onClick={() => update((current) => ({ ...current, meta: { school: "", className: "", grade: 3, teacher: "", ...current.meta, consentAt: new Date().toISOString() } }))}
        >
          I agree. Keep audio on this phone.
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      {progress ? (
        <div className="flex items-center justify-between gap-2 bg-indigo px-3 py-2 text-chalk" data-testid="bulk-bar">
          <span className="text-[18px] font-semibold">
            {t("{d} of {n} done", { d: progress.done + (step === "child" && attempt && !attempt.unclear ? 1 : 0), n: progress.total })}
          </span>
          <span className="flex gap-2">
            <button type="button" className="tap rounded-[10px] border border-chalk px-3 text-[16px]" onClick={dayOn ? nextInDay : nextInBulk}>
              {step === "child" ? t("Next child") : t("Skip")}
            </button>
            <button type="button" className="tap rounded-[10px] border border-chalk px-3 text-[16px]" onClick={() => go("#/class")}>
              {dayOn ? t("Stop for now") : t("Stop")}
            </button>
          </span>
        </div>
      ) : null}
      {step === "handoff" && student ? (
        <section className="grid gap-4 px-4 py-10 text-center" data-testid="handoff">
          <p className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-indigo text-[32px] font-bold text-chalk" aria-hidden>
            {student.name.slice(0, 2)}
          </p>
          <h2 className="text-[40px] font-bold leading-tight" lang={student.lang}>{student.name}</h2>
          <p className="text-[22px]">{t("Pass the phone to {n}", { n: student.name })}</p>
          <BigButton testId="handoff-start" onClick={() => setStep(db.demoMode ? "pick" : "noise")}>{t("Start")}</BigButton>
        </section>
      ) : null}
      {step === "command" ? (
        <>
          <Top title={t("Start a check")} onBack={() => go("#/class")} />
          <div className="grid gap-4 pl-14 pr-4 py-4">
            <WisprField
              value={text}
              onChange={setText}
              example="Try: 3B, Ravi ka story test start karo"
              testId="command-field"
              autoFocus
            />
            <button
              type="button"
              className="text-left text-[18px] font-semibold text-indigo underline"
              onClick={() => setText("3B, Ravi ka story test start karo")}
            >
              3B, Ravi ka story test start karo
            </button>
            <CommandBar
              onCommand={(cmd, said) => {
                const route = commandRoute(cmd, null);
                go(route ?? `#/class?cmd=${encodeURIComponent(said)}`);
              }}
            />
            <section data-testid="sample-lines">
              <p className="text-[17px] font-semibold text-indigo">{t("Say one of these to start a check")}</p>
              <ul className="mt-1">
                <li lang="en" className="py-1 text-[17px] leading-snug">class teen bee, Ravi ka story wala, start karo</li>
                <li lang="hi" className="py-1 text-[17px] leading-snug">कक्षा 3B रवि का स्टोरी टेस्ट शुरू करो</li>
                <li lang="kn" className="py-1 text-[17px] leading-snug">ರವಿ ಕಥೆ</li>
              </ul>
            </section>
            {parsed.ready && student && level ? null : (
            <div className="grid grid-cols-3 gap-2" data-testid="command-chips">
              <CommandChip label={t("Class")} value={parsed.classId ? parsed.classId.toUpperCase() : "—"} on={Boolean(parsed.classId)} />
              <CommandChip
                label={t("Child")}
                value={parsed.students.length === 1 ? parsed.students[0].name : "—"}
                on={parsed.students.length === 1}
              />
              <CommandChip label={t("Level")} value={parsed.level ? t(LEVEL_NAME[parsed.level]) : "—"} on={Boolean(parsed.level)} />
            </div>
            )}
            {text && !parsed.ready ? (
              <p className="text-[18px] leading-snug">
                {parsed.students.length > 1
                  ? t("Two children match. Tap one.")
                  : parsed.level
                    ? t("Say a child in 3B.")
                    : t("Say letters, words, sentences, paragraph or story.")}
              </p>
            ) : null}
            {parsed.students.length > 1 ? (
              <div className="grid gap-2">
                {parsed.students.map((item) => (
                  <BigButton key={item.id} tone="paper" onClick={() => parsed.level && begin(item, parsed.level)}>
                    <span lang={item.lang}>{item.name}</span>
                  </BigButton>
                ))}
              </div>
            ) : null}
            {parsed.ready && student && level ? (
              <Confirm
                student={student}
                level={level}
                choices={choices}
                passageId={passage?.id ?? ""}
                onPickPassage={setPassageId}
                demoMode={db.demoMode}
                onYes={() => begin(student, level)}
                onNo={() => setText("")}
              />
            ) : null}
          </div>
        </>
      ) : null}

      {step === "pick" ? (
        <>
          <Top title={t("Demo reading")} onBack={() => (homeStudent ? go("#/home") : setStep("command"))} />
          <div className="grid gap-3 pl-14 pr-4 py-4">
            <p className="text-[18px] leading-snug">{t("Pick a recorded child. The check uses their timing, not the room.")}</p>
            {student ? (
              <label className="text-[16px] font-semibold">
                {t("Reading language")}
                <select
                  className="mt-1 w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink"
                  data-testid="check-lang"
                  value={student.lang}
                  onChange={(e) => {
                    const lang = e.target.value as typeof student.lang;
                    update((d) => ({ ...d, students: d.students.map((s) => (s.id === student.id ? { ...s, lang } : s)) }));
                  }}
                >
                  {READ_LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </select>
              </label>
            ) : null}
            {DEMOS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`demo-${item.id}`}
                className={`tap rounded-[10px] border-[1.5px] px-4 text-left ${demo === item.id ? "border-indigo bg-indigo text-chalk" : "border-indigo"}`}
                onClick={() => setDemo(item.id)}
              >
                <span className="block text-[20px] font-semibold">{t(item.label)}</span>
                <span className="block text-[16px]">{t(item.note)}</span>
              </button>
            ))}
            <BigButton
              onClick={() => {
                setNoiseBad(false);
                setStep("noise");
              }}
            >
              {t("Use this reading")}
            </BigButton>
          </div>
        </>
      ) : null}

      {step === "noise" ? (
        <section className="grid min-h-screen place-items-center pl-14 pr-4 py-8 text-center" data-testid="noise">
          {student ? <p className="mb-3 text-[20px] font-semibold text-indigo">{t("Reading language")}: {READ_LANGS.find((l) => l.id === student.lang)?.label}</p> : null}
          {!(db.demoMode && demo !== "live") && !liveBrowser() ? <p className="mb-3 text-[18px]">{t("Live listening needs Chrome or Edge.")}</p> : null}
          {micError ? (
            <div className="grid gap-4">
              <p className="text-[28px] font-bold leading-tight">{micError}</p>
              <BigButton onClick={() => go("#/")}>Back</BigButton>
            </div>
          ) : noiseBad ? (
            <div className="grid gap-4" data-testid="noise-loud">
              <p className="text-[36px] font-bold leading-tight">{t("Move to a quieter spot")}</p>
              <BigButton
                onClick={() => {
                  setNoiseBad(false);
                  setNoiseTry((count) => count + 1);
                }}
              >
                {t("Try again")}
              </BigButton>
              <BigButton
                testId="noise-anyway"
                tone="paper"
                onClick={() => {
                  setNoiseBad(false);
                  setStep("read");
                }}
              >
                {t("Check anyway")}
              </BigButton>
            </div>
          ) : (
            <p className="text-[28px] font-bold">{t("Listening to the room…")}</p>
          )}
        </section>
      ) : null}

      {step === "read" && passage && student ? (
        <section className="flex h-[100dvh] flex-col px-4 pb-3 pt-4">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {(passage.grade ?? db.meta?.grade ?? 9) <= 2 ? <YoungPicture /> : null}
            <ReadAlong
              text={passage.text}
              lang={student.lang}
              words={words}
              interim={interim}
              variants={db.variants}
              nudgeText={nudgeOn ? nudge(student.lang) : undefined}
            />
          </div>
          <div className="flex shrink-0 justify-center pt-2">
            <MicRing elapsed={elapsed} total={listenSeconds(passage.level)} running onPress={() => finishRef.current()} />
          </div>
          {soft ? <p className="text-center text-[18px] font-semibold" role="status">{t("Speak a little louder")}</p> : null}
          {micError ? <p className="text-center text-[18px]">{micError}</p> : null}
        </section>
      ) : null}

      {step === "question" && passage && student ? (
        <section className="grid gap-4 pl-14 pr-4 py-8" data-testid="question">
          <p className="text-[18px] font-semibold text-indigo">{t("Question {n}", { n: qIndex + 1 })}</p>
          <p className="text-[28px] font-bold leading-snug" lang={student.lang}>
            {passage.questions?.[qIndex]?.prompt}
          </p>
          <SpeakerButton onClick={() => void speak(passage.questions?.[qIndex]?.prompt ?? "", student.lang)} />
          {heardAnswer ? (
            <p className="text-[24px] text-leaf" lang={student.lang}>
              {heardAnswer}
            </p>
          ) : (
            <p className="text-[18px]">{t("Listening…")}</p>
          )}
          {!(db.demoMode && demo !== "live") ? (
            <BigButton
              onClick={() => {
                void listenOnce(student.lang).then((answer) => acceptAnswer(answer || "…"));
              }}
            >
              {t("Listen to the answer")}
            </BigButton>
          ) : null}
        </section>
      ) : null}

      {step === "retell" && passage && student ? (
        <section className="grid gap-4 pl-14 pr-4 py-8" data-testid="retell">
          <p className="text-[28px] font-bold leading-snug">{t("Now tell the story in your own words.")}</p>
          <p className="text-[24px] text-leaf" lang={student.lang}>
            {heardAnswer || t("Listening…")}
          </p>
          {!(db.demoMode && demo !== "live") ? (
            <BigButton onClick={() => void listenOnce(student.lang, 15000).then((text) => acceptRetell(text || "…"))}>{t("Start retelling")}</BigButton>
          ) : null}
        </section>
      ) : null}

      {step === "child" && attempt && student ? (
        <ChildResult
          attempt={attempt}
          student={student}
          passage={passage}
          home={Boolean(homeStudent)}
          quiet={dayOn}
          attempts={db.attempts}
          approx={!(db.demoMode && demo !== "live") && !indianEngineConfigured()}
          grade={passage?.grade ?? db.meta?.grade ?? 1}
          cheer={cheerOn}
        />
      ) : null}
    </main>
  );
}

function CommandChip({ label, value, on }: { label: string; value: string; on: boolean }) {
  return (
    <div className={`rounded-[4px] border-b-2 px-2 py-1 ${on ? "border-indigo" : "border-rule"}`}>
      <p className="text-[14px] font-semibold text-indigo">{label}</p>
      <p className={`truncate text-[18px] leading-tight ${on ? "font-bold" : "text-ink/60"}`}>{value}</p>
    </div>
  );
}

function Confirm({
  student,
  level,
  choices,
  passageId,
  onPickPassage,
  demoMode,
  onYes,
  onNo,
}: {
  student: Student;
  level: Level;
  choices: Passage[];
  passageId: string;
  onPickPassage: (id: string) => void;
  demoMode: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const { t } = useT();
  const { db } = useStore();
  return (
    <section className="grid gap-3 rounded-[4px] border border-rule bg-white p-4" data-testid="confirm">
      <div className="grid grid-cols-3 gap-2">
        <CommandChip label={t("Class")} value={db.meta?.className || "3B"} on />
        <CommandChip label={t("Child")} value={student.name} on />
        <CommandChip label={t("Level")} value={t(LEVEL_NAME[level])} on />
      </div>
      {choices.length > 1 ? (
        <div className="grid gap-2">
          {choices.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tap rounded-[10px] border-[1.5px] px-3 text-left text-[18px] ${item.id === passageId ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`}
              onClick={() => onPickPassage(item.id)}
            >
              {item.title}
              {item.custom ? t(" · yours") : ""}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" data-testid="confirm-yes" className="tap rounded-[10px] bg-leaf text-[32px] text-chalk" onClick={onYes} aria-label={t("Yes, start")}>
          ✓
        </button>
        <button type="button" data-testid="confirm-no" className="tap rounded-[10px] bg-indigo text-[32px] text-chalk" onClick={onNo} aria-label={t("No, clear")}>
          ✗
        </button>
      </div>
      {demoMode ? <p className="text-[16px]">{t("Next you can pick a demo reading.")}</p> : null}
    </section>
  );
}

function YoungPicture() {
  return (
    <svg viewBox="0 0 64 40" className="mx-auto h-16 w-24" aria-hidden>
      <circle cx="14" cy="12" r="6" fill="#f2b544" />
      <rect x="28" y="8" width="24" height="18" rx="2" fill="#1f2f8f" />
      <rect x="30" y="12" width="20" height="2" fill="#f7f9fd" />
      <rect x="30" y="16" width="14" height="2" fill="#f7f9fd" />
    </svg>
  );
}

function ChildResult({
  attempt,
  student,
  passage,
  home,
  quiet,
  attempts,
  approx,
  grade,
  cheer,
}: {
  attempt: Attempt;
  student: Student;
  passage: Passage | undefined;
  home: boolean;
  quiet: boolean;
  attempts: Attempt[];
  approx: boolean;
  grade: number;
  cheer: boolean;
}) {
  const { t } = useT();
  const level = passage?.level ?? "story";
  const stats = parentStats(student, attempts);
  const practiseStops = attempt.diagnosis === "phrasing";
  const line = attempt.unclear
    ? unclearSpeech(student.lang)
    : praise(student.lang, bestSkill(attempt, level), practiseStops ? "" : attempt.practiceWord);
  const punct = attempt.punctuation.total ? attempt.punctuation.hit / attempt.punctuation.total : 1;
  const target = gradeTarget(grade, student.lang);
  const questions = attempt.alignment.filter((token) => token.punct === "?").length;
  const rose = Math.round((attempt.prosody?.qRise ?? 0) * (questions || 1));
  const skills = [
    { label: t("Sounds"), ratio: attempt.accuracy },
    { label: t("Steady"), ratio: Math.min(1, attempt.wcpm / BENCHMARK[level]) },
    { label: t("Pauses"), ratio: punct },
  ];
  if (attempt.comprehension !== null) skills.push({ label: t("Story"), ratio: attempt.comprehension });

  return (
    <section className="grid gap-4 pl-14 pr-4 py-6" data-testid="child-result">
      {attempt.unclear ? (
        <>
          <h2 className="text-[36px] font-bold leading-tight">{t("Unclear audio — retest")}</h2>
          <p className="text-[22px] leading-snug" lang={student.lang}>
            {unclearSpeech(student.lang)}
          </p>
          <SpeakerButton onClick={() => void speak(unclearSpeech(student.lang), student.lang)} />
          <BigButton onClick={() => go(home ? `#/home/${student.id}` : location.hash.includes("bulk=1") || location.hash.includes("day=1") ? location.hash : "#/test")}>{t("Try again")}</BigButton>
        </>
      ) : (
        <>
          {grade <= 2 && !quiet ? <YoungPicture /> : null}
          {quiet ? null : (
            <h2 className={`text-[32px] font-bold leading-tight ${cheer ? "level-up" : ""}`} aria-live="polite">
              {t(LEVEL_NAME[attempt.levelAssigned])} · {t("Next step")}
            </h2>
          )}
          {cheer && !quiet ? <p className="text-[22px] font-bold text-leaf">{t("Level up")}</p> : null}
          <p className="text-[26px] font-bold leading-snug" lang={student.lang} data-testid="praise">{line}</p>
          <SpeakerButton onClick={() => void speak(line, student.lang)} />
          <BigButton tone="paper" onClick={() => go(`#/practice/${student.id}?mode=${attempt.diagnosis ?? "decoding"}`)}>
            {practiseStops ? t("Practise the stops") : t("Practise {w}", { w: attempt.practiceWord })}
          </BigButton>
          {quiet ? null : <details className="rounded-[10px] border border-rule bg-white p-3">
            <summary className="cursor-pointer text-[18px] font-semibold">{t("More")}</summary>
            <p className="mt-2 text-[18px]">{t("Grade {n} target: {x} WCPM", { n: grade, x: target.wcpm })}</p>
            <div className="mt-2 grid gap-3">
              {skills.map((skill) => (
                <div key={skill.label} className="flex items-center justify-between gap-3">
                  <span className="text-[20px] font-semibold">{skill.label}</span>
                  <Stars count={starCount(skill.ratio)} />
                </div>
              ))}
            </div>
            {attempt.prosody ? (
              <div className="mt-3" data-testid="expression">
                <p className="text-[18px] font-semibold">{t("Expression (beta)")}</p>
                {(["expr", "phrasing", "smooth", "pace"] as const).map((key) => (
                  <div key={key} className="mt-1 h-3 rounded bg-indigo/20">
                    <div className="h-3 rounded bg-indigo" style={{ width: `${((attempt.prosody?.teacher?.[key] ?? attempt.prosody?.mfs[key] ?? 1) / 4) * 100}%` }} />
                  </div>
                ))}
                <p className="mt-2 text-[18px]" lang={student.lang}>{expressionLine(student.lang, questions ? rose : 0, questions)}</p>
              </div>
            ) : null}
            {approx ? <p className="mt-2 text-[14px]">{t("Speed is approximate (browser speech)")}</p> : null}
            {home ? (
              <BigButton tone="paper" onClick={() => go("#/home")}>{t("Back home")}</BigButton>
            ) : (
              <BigButton testId="open-card" onClick={() => go(`#/result/${attempt.id}`)}>{t("Teacher card")}</BigButton>
            )}
          </details>}
          {home && !quiet ? (
            <div className="rounded-[4px] bg-indigo px-4 py-5 text-chalk" data-testid="parent-line">
              <p className="text-[64px] font-bold leading-none">{stats.words}</p>
              <p className="mt-1 text-[28px] font-semibold">{stats.delta >= 0 ? `+${stats.delta}` : stats.delta}</p>
              <p className="mt-3 text-[22px] leading-snug" lang={student.lang}>
                {stats.text}
              </p>
              <p className="mt-2 text-[16px] text-chalk/80">{stats.english}</p>
              <div className="mt-4">
                <SpeakerButton label={t("Hear it again")} onClick={() => void speak(stats.text, student.lang)} />
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
