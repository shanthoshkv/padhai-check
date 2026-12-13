import { useEffect, useState } from "react";
import { deleteClip } from "../speech/audioStore";
import { speak } from "../speech/tts";
import type { ManchAnswer, ManchSession } from "../types";
import { questionLimit, roomById, ROOMS } from "./content";
import { Back, CoachCard, Consent, MicTake, type TakeResult } from "./bits";
import { coach, interruptAt, missedKeys, nextQuestion, roomForGoal, strictLimit, type Asked, type BankQ } from "./score";
import { mid, useManch } from "./state";
import { mt } from "./strings";
import { go } from "../router";

export function Panel({ id }: { id?: string }) {
  const { m, ui, speak: speakLang, save } = useManch();
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const picked = id || roomForGoal(m.profile?.goal ?? "job");
  const room = roomById(picked);
  const [pressure, setPressure] = useState(false);
  const [history, setHistory] = useState<Asked[]>([]);
  const [answers, setAnswers] = useState<ManchAnswer[]>([]);
  const [phase, setPhase] = useState<"intro" | "speak" | "answer" | "debrief">("intro");
  const [pending, setPending] = useState<TakeResult | null>(null);
  const [cut, setCut] = useState(0);
  const question = nextQuestion(room.questions, history, speakLang);
  const limit = strictLimit(questionLimit(answers.length), pressure);

  useEffect(() => {
    if (phase !== "speak" || !question) return;
    let dead = false;
    window.speechSynthesis?.cancel();
    const line = speakLang === "hi" ? question.hi : question.en;
    void speak(line, speakLang).then(() => {
      if (!dead) {
        setCut(pressure ? interruptAt(limit, Math.random()) : 0);
        setPhase("answer");
      }
    });
    return () => {
      dead = true;
      window.speechSynthesis?.cancel();
    };
  }, [phase, question?.id, speakLang]);

  function commit(payload: TakeResult, keep: boolean, current: BankQ) {
    let clipId = payload.clipId;
    if (!keep && clipId) {
      void deleteClip(clipId);
      clipId = undefined;
    }
    const heard = payload.transcript;
    const missed = missedKeys(heard, current.keys, speakLang).length;
    const answer: ManchAnswer = {
      qid: current.id,
      prompt: speakLang === "hi" ? current.hi : current.en,
      talkSec: payload.measures.talkSec,
      limitSec: limit,
      fillers: payload.measures.fillers,
      fillersPerMin: payload.measures.fillersPerMin,
      wpm: payload.measures.wpm,
      signposts: payload.measures.signposts.length,
      strongStart: payload.measures.strongStart,
      timeOk: payload.measures.timeOk,
      upspeak: payload.measures.upspeak,
      keysHit: Math.max(0, current.keys.length - missed),
      keyCount: current.keys.length,
      clipId,
      restartSec: payload.restartSec,
    };
    const nextHistory = [...history, { qid: current.id, heard }];
    const nextAnswers = [...answers, answer];
    setHistory(nextHistory);
    setAnswers(nextAnswers);
    setPending(null);
    const upcoming = nextQuestion(room.questions, nextHistory, speakLang);
    if (!upcoming || nextHistory.length >= 5) {
      const advice = overall(nextAnswers);
      const session: ManchSession = {
        id: mid(),
        room: room.id,
        at: new Date().toISOString(),
        pressure,
        answers: nextAnswers,
        win: advice.win,
        fix: advice.fix,
      };
      const profile = m.profile ? { ...m.profile, consent: keep } : m.profile;
      save({ ...m, profile, sessions: [...m.sessions, session].slice(-20) });
      setPhase("debrief");
    } else setPhase("speak");
  }

  function onDone(payload: TakeResult) {
    if (!question) return;
    if (m.profile?.consent == null && payload.clipId) {
      setPending(payload);
      return;
    }
    commit(payload, m.profile?.consent !== false, question);
  }

  const advice = answers.length ? overall(answers) : null;
  return (
    <div className="m-grid" data-testid="manch-panel">
      <Back hash="#/manch" label={tr("Back")} />
      <p className="m-kicker">{tr("The Panel")}</p>
      <h1 className="text-[26px] font-bold">{speakLang === "hi" ? room.hi : room.en}</h1>
      {phase === "intro" ? (
        <>
          <div className="m-grid">
            {room.personas.map((persona) => (
              <div key={persona.name} className="m-card">
                <p className="text-[18px] font-bold">{persona.name}</p>
                <p>{speakLang === "hi" ? persona.roleHi : persona.role}</p>
                <p className="m-muted">{tr(persona.style === "warm" ? "Warm" : persona.style === "tough" ? "Tough" : "Neutral")}</p>
              </div>
            ))}
          </div>
          <button type="button" className="m-ghost" data-testid="manch-pressure" onClick={() => setPressure((value) => !value)}>
            {tr("Pressure")} · {pressure ? tr("On") : tr("Off")}
          </button>
          <div className="m-grid">
            {ROOMS.map((item) => (
              <button key={item.id} type="button" className="m-link" onClick={() => go(`#/manch/panel/${item.id}`)}>{speakLang === "hi" ? item.hi : item.en}</button>
            ))}
          </div>
          <button type="button" className="m-btn" data-testid="manch-panel-start" onClick={() => setPhase("speak")}>{tr("Start")}</button>
          <p className="m-muted">{tr("Manch measures how you speak, not what you think.")}</p>
        </>
      ) : null}
      {phase !== "intro" && phase !== "debrief" && question ? (
        <>
          <p data-testid="manch-qcount">{tr("Question {n} of 5", { n: Math.min(5, history.length + 1) })}</p>
          <p className="m-card text-[22px] font-semibold">{speakLang === "hi" ? question.hi : question.en}</p>
          {phase === "speak" ? <p>{tr("The panel is speaking.")}</p> : null}
          {phase === "answer" ? (
            <MicTake
              key={question.id}
              ui={ui}
              lang={speakLang}
              limit={limit}
              drill="star"
              autoStart
              interruptAtSec={pressure ? cut : undefined}
              interruptLine={pressure ? (speakLang === "hi" ? "स्पष्ट कहिए." : "Be specific.") : undefined}
              onDone={onDone}
            />
          ) : null}
          {pending && question ? (
            <Consent ui={ui} onSave={() => commit(pending, true, question)} onScores={() => commit(pending, false, question)} />
          ) : null}
        </>
      ) : null}
      {phase === "debrief" && advice ? (
        <div className="m-grid" data-testid="manch-debrief">
          <h2 className="text-[24px] font-bold">{tr("Debrief")}</h2>
          <CoachCard ui={ui} win={advice.win} fix={advice.fix} next={advice.next} word={advice.word} />
          {answers.map((answer, index) => (
            <div key={`${answer.qid}-${index}`} className="m-card m-grid">
              <p className="font-bold">{answer.prompt}</p>
              <p className="m-row"><span>{tr("Time")}</span><span>{answer.talkSec.toFixed(0)} / {answer.limitSec}s</span></p>
              <p className="m-row"><span>{tr("Fillers")}</span><span>{answer.fillers}</span></p>
              <p className="m-row"><span>{tr("Structure")}</span><span>{answer.keysHit}/{answer.keyCount}</span></p>
              {answer.restartSec != null ? <p className="m-row"><span>{tr("Recovery")}</span><span>{answer.restartSec.toFixed(1)}s</span></p> : null}
              <Replay id={answer.clipId} label={tr("Replay")} empty={tr("No clip saved.")} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function overall(answers: ManchAnswer[]) {
  const n = Math.max(1, answers.length);
  const measures = {
    talkSec: answers.reduce((sum, item) => sum + item.talkSec, 0) / n,
    wpm: answers.reduce((sum, item) => sum + item.wpm, 0) / n,
    fillers: answers.reduce((sum, item) => sum + item.fillers, 0),
    fillersPerMin: answers.reduce((sum, item) => sum + item.fillersPerMin, 0) / n,
    hedges: 0,
    hedgesPerMin: 0,
    upspeak: answers.reduce((sum, item) => sum + item.upspeak, 0) / n,
    deliberate: 0,
    deadAir: 0,
    signposts: [] as string[],
    strongStart: answers.every((item) => item.strongStart),
    timeOk: answers.every((item) => item.timeOk),
    beforeBell: answers.every((item) => item.talkSec <= item.limitSec + 0.05),
    trailingOff: false,
    paceOk: true,
    pauseHit: 1,
    topWord: "basically",
    tokens: Math.max(1, answers.reduce((sum, item) => sum + item.fillers, 0) * 2),
  };
  if (measures.tokens < 8) measures.tokens = 8;
  return coach(measures, "panel");
}

export function Replay({ id, label, empty }: { id?: string; label: string; empty: string }) {
  const [note, setNote] = useState("");
  return (
    <button
      type="button"
      className="m-ghost"
      onClick={() => {
        if (!id) {
          setNote(empty);
          return;
        }
        void import("../speech/audioStore").then(async ({ loadClip }) => {
          const blob = await loadClip(id);
          if (!blob) {
            setNote(empty);
            return;
          }
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          void audio.play();
        });
      }}
    >
      {note || label}
    </button>
  );
}
