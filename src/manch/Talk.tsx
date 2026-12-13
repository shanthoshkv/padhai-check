import { useEffect, useMemo, useRef, useState } from "react";
import { tokenizePassage } from "../score/align";
import { advance, raStart } from "../readalong";
import { WisprField } from "../ui";
import type { ManchRep } from "../types";
import { Back, CoachCard, Consent, MicTake, type TakeResult } from "./bits";
import { Meter } from "./Drill";
import { KeptFile, Replay } from "./Panel";
import { alignSections, audienceQuestions, bumpStreak, coach, coverage, isGoodRep, ladderIndex, LADDER, splitScript } from "./score";
import { mid, useManch } from "./state";
import { mt } from "./strings";

export function Talk() {
  const { m, ui, speak, save } = useManch();
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const [script, setScript] = useState("");
  const [hide, setHide] = useState(false);
  const [points, setPoints] = useState(false);
  const [liveWords, setLiveWords] = useState<string[]>([]);
  const [result, setResult] = useState<TakeResult | null>(null);
  const [ask, setAsk] = useState(false);
  const [run, setRun] = useState(0);
  const sections = useMemo(() => splitScript(script), [script]);
  const plan = sections.reduce((sum, section) => sum + section.planSec, 0);
  const limit = Math.max(20, plan || 60);

  function remember(payload: TakeResult, keep: boolean) {
    let clipId = payload.clipId;
    if (!keep && clipId) {
      const drop = clipId;
      void import("../speech/audioStore").then(({ deleteClip }) => deleteClip(drop));
      clipId = undefined;
    }
    const room = LADDER[ladderIndex(m.reps)].id;
    const rep: ManchRep = {
      id: mid(),
      drill: "talk",
      at: new Date().toISOString(),
      room,
      talkSec: payload.measures.talkSec,
      limitSec: limit,
      wpm: payload.measures.wpm,
      fillersPerMin: payload.measures.fillersPerMin,
      hedgesPerMin: payload.measures.hedgesPerMin,
      upspeak: payload.measures.upspeak,
      deliberate: payload.measures.deliberate,
      deadAir: payload.measures.deadAir,
      signposts: payload.measures.signposts.length,
      strongStart: payload.measures.strongStart,
      timeOk: payload.measures.timeOk,
      beforeBell: payload.measures.beforeBell,
      trailingOff: payload.measures.trailingOff,
      pauseHit: payload.measures.pauseHit,
      good: isGoodRep(payload.measures),
      melody: payload.measures.melody,
      loudness: payload.measures.loudness,
      clipId,
      transcript: payload.transcript.slice(0, 1500),
    };
    const profile = m.profile ? { ...m.profile, consent: keep } : m.profile;
    save({ ...m, profile, reps: [...m.reps, rep].slice(-80), streak: bumpStreak(m.streak) });
  }

  const advice = result ? coach(result.measures, "elevator") : null;
  const paced = result ? alignSections(sections, result.words) : [];
  const questions = result ? audienceQuestions(script, speak) : [];
  return (
    <div className="m-grid" data-testid="manch-talk">
      <Back hash="#/manch" label={tr("Back")} />
      <h1 className="text-[26px] font-bold">{tr("Talk rehearsal")}</h1>
      {!result ? (
        <>
          <p>{tr("Paste or dictate the script. Blank lines or ## start a section.")}</p>
          <div className="rounded-[12px] bg-white p-3 text-ink">
            <WisprField value={script} onChange={setScript} example="## Open" testId="manch-script" />
          </div>
          <p className="m-row"><span>{tr("Estimated time")}</span><span>{plan || 0}s</span></p>
          {sections.map((section) => (
            <p key={section.title} className="m-row"><span>{section.title}</span><span>{section.planSec}s</span></p>
          ))}
          <button type="button" className="m-ghost" onClick={() => setHide((value) => !value)}>{hide ? tr("Show the script") : tr("Hide the script")}</button>
          <button type="button" className="m-ghost" onClick={() => setPoints((value) => !value)}>{tr("Key points")}</button>
          {points ? (
            <ul className="m-card">
              {sections.map((section) => <li key={section.title}>{section.title}: {section.body.split("\n")[0]}</li>)}
            </ul>
          ) : null}
          {!hide && script.trim() ? <Prompter script={script} heard={liveWords} /> : null}
          <MicTake
            key={run}
            ui={ui}
            lang={speak}
            limit={limit}
            drill="elevator"
            onWords={setLiveWords}
            onDone={(payload) => {
              setLiveWords(payload.words.map((word) => word.text));
              setResult(payload);
              if (m.profile?.consent == null) setAsk(true);
              else remember(payload, Boolean(m.profile?.consent));
            }}
          />
        </>
      ) : (
        <>
          {ask ? <Consent ui={ui} onSave={() => { setAsk(false); remember(result, true); }} onScores={() => { setAsk(false); remember(result, false); }} /> : null}
          <Replay id={result.clipId} label={tr("Play what I just said")} empty={tr("No clip saved.")} />
          {result.clipId && m.profile?.consent === true ? <KeptFile id={result.clipId} ui={ui} /> : null}
          {advice ? <CoachCard ui={ui} win={advice.win} fix={advice.fix} next={advice.next} word={advice.word} /> : null}
          <Meter ui={ui} m={result.measures} />
          {sections.map((section, index) => (
            <div key={section.title} className="m-card m-grid">
              <p className="font-bold">{section.title}</p>
              <p className="m-row"><span>{tr("Time")}</span><span>{paced[index]?.sec.toFixed(0) ?? 0}s / {section.planSec}s</span></p>
              <p className="m-row"><span>{tr("Pace")}</span><span>{tr(paced[index]?.pace === "rushed" ? "Rushed" : paced[index]?.pace === "dragged" ? "Dragged" : "Steady")}</span></p>
              <p className="m-row"><span>{tr("Covered")}</span><span>{Math.round((paced[index]?.covered ?? coverage(section.body, result.transcript)) * 100)}%</span></p>
            </div>
          ))}
          <h2 className="text-[20px] font-bold">{tr("Audience questions")}</h2>
          {questions.map((question) => <p key={question} className="m-card">{question}</p>)}
          <button type="button" className="m-btn" onClick={() => { setResult(null); setLiveWords([]); setRun((value) => value + 1); }}>{tr("Try again")}</button>
        </>
      )}
    </div>
  );
}

function Prompter({ script, heard }: { script: string; heard: string[] }) {
  const tokens = useMemo(() => tokenizePassage(script), [script]);
  const state = advance(tokens, heard, raStart(tokens.length), []);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [state.cursor]);
  return (
    <p className="m-script m-card" data-testid="manch-prompter">
      {tokens.map((token, index) => (
        <span key={`${token.word}-${index}`} ref={index === state.cursor ? ref : undefined} className={index < state.cursor ? "m-muted" : index === state.cursor ? "now" : ""}>
          {token.word}{token.punct}{" "}
        </span>
      ))}
    </p>
  );
}
