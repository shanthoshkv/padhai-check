import { useState } from "react";
import { go } from "../router";
import { deleteClip } from "../speech/audioStore";
import { dayKey } from "../score/habit";
import type { ManchGoal, ManchRep } from "../types";
import { DRILLS, drillLimit, drillPrompt, powerMarkCount } from "./content";
import { Back, CoachCard, Consent, MicTake, type TakeResult } from "./bits";
import { KeptFile, Replay } from "./Panel";
import { bumpStreak, coach, isGoodRep, ladderIndex, LADDER, melodyWord, pauseMarks, twoMinute } from "./score";
import { mid, useManch } from "./state";
import { mt } from "./strings";

export function Drill({ id }: { id?: string }) {
  const { m, ui, speak, save } = useManch();
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const goal = m.profile?.goal ?? "job";
  if (!id) {
    return (
      <div className="m-grid">
        <Back hash="#/manch" label={tr("Back")} />
        <h1 className="text-[28px] font-bold">{tr("Drills")}</h1>
        {DRILLS.map((drill) => (
          <button key={drill.id} type="button" className="m-card text-left" data-testid={`manch-drill-${drill.id}`} onClick={() => go(`#/manch/drill/${drill.id}`)}>
            <span className="block text-[20px] font-bold">{ui === "hi" ? drill.hi : ui === "kn" ? drill.kn : drill.en}</span>
            <span className="m-muted">{drill.note}</span>
          </button>
        ))}
      </div>
    );
  }
  return <DrillRun id={id} goal={goal} ui={ui} speak={speak} m={m} save={save} tr={tr} />;
}

function DrillRun({
  id,
  goal,
  ui,
  speak,
  m,
  save,
  tr,
}: {
  id: string;
  goal: ManchGoal;
  ui: string;
  speak: "en" | "hi";
  m: ReturnType<typeof useManch>["m"];
  save: ReturnType<typeof useManch>["save"];
  tr: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const prompt = drillPrompt(id, goal, dayKey());
  const limit = drillLimit(id, goal);
  const marks = id === "power" ? powerMarkCount(speak) : pauseMarks("");
  const [take, setTake] = useState(0);
  const [first, setFirst] = useState<TakeResult | null>(null);
  const [result, setResult] = useState<TakeResult | null>(null);
  const [ask, setAsk] = useState(false);
  const [run, setRun] = useState(0);
  const text = speak === "hi" ? prompt.hi : prompt.en;
  const line = coach(result?.measures ?? emptyMeasures(), id === "open" && take === 1 ? "close" : id);

  function remember(payload: TakeResult, keepAudio: boolean) {
    let clipId = payload.clipId;
    const base = first && id === "open" ? first : null;
    if (!keepAudio) {
      if (clipId) void deleteClip(clipId);
      if (base?.clipId) void deleteClip(base.clipId);
      clipId = undefined;
    } else if (base?.clipId && base.clipId !== clipId) void deleteClip(base.clipId);
    const measures = base
      ? { ...payload.measures, strongStart: base.measures.strongStart, talkSec: base.measures.talkSec + payload.measures.talkSec }
      : payload.measures;
    const room = LADDER[ladderIndex(m.reps)].id;
    const rep: ManchRep = {
      id: mid(),
      drill: id,
      at: new Date().toISOString(),
      room,
      talkSec: measures.talkSec,
      limitSec: limit,
      wpm: measures.wpm,
      fillersPerMin: measures.fillersPerMin,
      hedgesPerMin: measures.hedgesPerMin,
      upspeak: measures.upspeak,
      deliberate: measures.deliberate,
      deadAir: measures.deadAir,
      signposts: measures.signposts.length,
      strongStart: measures.strongStart,
      timeOk: base ? base.measures.timeOk && measures.timeOk : measures.timeOk,
      beforeBell: measures.beforeBell,
      trailingOff: measures.trailingOff,
      pauseHit: measures.pauseHit,
      good: isGoodRep(measures),
      melody: measures.melody,
      loudness: measures.loudness,
      clipId,
      transcript: `${base ? `${base.transcript} ` : ""}${payload.transcript}`.slice(0, 1500),
    };
    const reps = [...m.reps, rep].slice(-80);
    const profile = m.profile ? { ...m.profile, consent: keepAudio } : m.profile;
    save({ ...m, profile, reps, streak: bumpStreak(m.streak) });
  }

  function onDone(payload: TakeResult) {
    if (id === "open" && take === 0) {
      setFirst(payload);
      setTake(1);
      setRun((value) => value + 1);
      return;
    }
    setResult(payload);
    if (m.profile?.consent == null) setAsk(true);
    else remember(payload, m.profile.consent);
  }

  const shown = result?.measures;
  const advice = result ? coach(id === "open" ? { ...result.measures, strongStart: first?.measures.strongStart ?? result.measures.strongStart } : result.measures, id === "open" ? "close" : id) : line;
  return (
    <div className="m-grid" data-testid="manch-drill-run">
      <Back hash="#/manch/drill" label={tr("Back")} />
      <h1 className="text-[26px] font-bold">{ui === "hi" ? DRILLS.find((drill) => drill.id === id)?.hi : DRILLS.find((drill) => drill.id === id)?.en}</h1>
      <p className="m-card text-[22px] font-semibold" data-testid="manch-prompt">{id === "open" && take === 1 ? tr("Now the close. Fifteen seconds.") : text}</p>
      {id === "power" ? <p className="m-muted">{tr("Try again and pause at every slash")}</p> : null}
      {result ? (
        <>
          {ask ? <Consent ui={ui} onSave={() => { setAsk(false); remember(result, true); }} onScores={() => { setAsk(false); remember(result, false); }} /> : null}
          <Replay id={result.clipId} label={tr("Play what I just said")} empty={tr("No clip saved.")} />
          {result.clipId && m.profile?.consent === true ? <KeptFile id={result.clipId} ui={ui} /> : null}
          <CoachCard ui={ui} win={advice.win} fix={advice.fix} next={advice.next} word={advice.word} />
          {shown ? <Meter ui={ui} m={shown} /> : null}
          <button type="button" className="m-btn" onClick={() => { setResult(null); setFirst(null); setTake(0); setRun((value) => value + 1); }}>{tr("Try again")}</button>
        </>
      ) : (
        <MicTake key={`${run}-${take}`} ui={ui} lang={speak} limit={limit} drill={id === "open" && take === 1 ? "close" : id} marks={marks} onDone={onDone} />
      )}
    </div>
  );
}

function emptyMeasures() {
  return {
    talkSec: 0, wpm: 0, fillers: 0, fillersPerMin: 0, hedges: 0, hedgesPerMin: 0, upspeak: 0, deliberate: 0, deadAir: 0,
    signposts: [] as string[], strongStart: false, timeOk: false, beforeBell: true, trailingOff: false, paceOk: false, pauseHit: 1, topWord: "", tokens: 0,
    melody: null, loudness: null,
  };
}

export function Meter({ ui, m }: { ui: string; m: { talkSec: number; wpm: number; fillersPerMin: number; beforeBell: boolean; strongStart: boolean; deadAir: number; deliberate: number; melody: number | null; loudness: number | null; signposts: string[] | number } }) {
  const tr = (key: string) => mt(ui, key);
  const posts = Array.isArray(m.signposts) ? m.signposts.length : m.signposts;
  const melody = m.melody == null ? tr("Needs a microphone") : `${m.melody} ${tr("semitones")} · ${tr(melodyWord(m.melody))}`;
  const loud = m.loudness == null ? tr("Needs a microphone") : `${m.loudness} ${tr("dB")}`;
  return (
    <div className="m-card m-grid" data-testid="manch-meter">
      <p className="m-row"><span>{tr("Time")}</span><span>{Math.round(m.talkSec)}{tr("s")}</span></p>
      <p className="m-row"><span>{tr("Two-minute rule")}</span><span>{tr(twoMinute(m.talkSec))}</span></p>
      <p className="m-row"><span>{tr("Pace")}</span><span>{m.wpm} {tr("words a minute")}</span></p>
      <p className="m-row"><span>{tr("Fillers")}</span><span>{m.fillersPerMin.toFixed(1)}</span></p>
      <p className="m-row" data-testid="manch-melody"><span>{tr("Melody")}</span><span>{melody}</span></p>
      <p className="m-row"><span>{tr("Loudness")}</span><span>{loud}</span></p>
      <p className="m-row"><span>{tr("Useful silence")}</span><span>{m.deliberate}</span></p>
      <p className="m-row"><span>{tr("Before the bell")}</span><span>{m.beforeBell ? tr("Yes") : tr("No")}</span></p>
      <p className="m-row"><span>{tr("Strong start")}</span><span>{m.strongStart ? tr("Yes") : tr("No")}</span></p>
      <p className="m-row"><span>{tr("Dead air")}</span><span>{m.deadAir}</span></p>
      <p className="m-row"><span>{tr("Signposts")}</span><span>{posts}</span></p>
      <button type="button" className="m-link" onClick={() => go("#/manch/skills")}>{tr("Skills")}</button>
    </div>
  );
}
