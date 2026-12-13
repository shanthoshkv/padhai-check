import { useEffect, useRef, useState } from "react";
import { HI_EN, KN_EN, LISTEN } from "../content/bridge";
import { promptsFor, type SpeakKind, type SpeakPrompt } from "../content/speak";
import { addStrings, useT } from "../i18n";
import { go } from "../router";
import { keptClipIds } from "../score/clips";
import { dayKey, nextStreak, pickIndex } from "../score/habit";
import { feedback, measureSpeaking, type SpeakMeasures } from "../score/speaking";
import { deleteClip, loadClip, saveClip } from "../speech/audioStore";
import { openEar, type EarFrame } from "../speech/capture";
import { startWebSpeech } from "../speech/stt";
import { speak } from "../speech/tts";
import { useStore } from "../store";
import pack from "../strings/speak";
import type { Lang, Passage, Word } from "../types";
import { BigButton, SpeakerButton, Top } from "../ui";

addStrings(pack);

const LABEL: Record<SpeakKind, string> = {
  picture: "Picture talk",
  retell: "Listen and retell",
  show: "Show and tell",
  role: "Role play",
  jam: "Just a minute",
  debate: "Debate and interview",
};
const PARTS = ["Opening", "Reason", "Example", "Closing"] as const;

function uiLine(lang: string): "en" | "hi" | "kn" {
  return lang === "hi" || lang === "kn" ? lang : "en";
}

function passageOf(prompt: SpeakPrompt, lang: Lang, text: string): Passage {
  return { id: prompt.id, lang, level: "story", title: prompt.id, text, questions: [{ prompt: text, keywords: prompt.keys }] };
}

function Picture({ name }: { name: string }) {
  const box = { width: 96, height: 96, viewBox: "0 0 96 96", "aria-hidden": true as const };
  if (name === "sun") return <svg {...box}><circle cx="48" cy="40" r="14" fill="#e6a817" /><path d="M48 8v10M48 62v10M16 40H6M90 40H80M24 16l8 8M72 16l-8 8M24 64l8-8M72 64l-8-8" stroke="#e6a817" strokeWidth="4" /></svg>;
  if (name === "market") return <svg {...box}><rect x="18" y="40" width="60" height="28" fill="#c46b3a" /><path d="M14 40h68l-8-16H22z" fill="#e6a817" /></svg>;
  if (name === "school") return <svg {...box}><rect x="22" y="36" width="52" height="36" fill="#3d4a8a" /><path d="M16 36 L48 14 L80 36z" fill="#c46b3a" /></svg>;
  if (name === "rain") return <svg {...box}><path d="M28 48a16 16 0 0 1 32-8 12 12 0 1 1 4 24H32a12 12 0 0 1-4-16z" fill="#8aa0c8" /><path d="M30 70l-6 12M48 70l-6 12M66 70l-6 12" stroke="#3d4a8a" strokeWidth="3" /></svg>;
  return <svg {...box}><rect x="16" y="36" width="64" height="24" rx="6" fill="#e6a817" /><circle cx="30" cy="66" r="6" fill="#243" /><circle cx="68" cy="66" r="6" fill="#243" /></svg>;
}

export function Speak() {
  const { db, update } = useStore();
  const { t, lang } = useT();
  const ui = uiLine(lang);
  const grade = db.meta?.grade ?? 3;
  const speechLang: Lang = db.meta?.readLang ?? (ui === "en" ? "en" : ui);
  const prompts = promptsFor(grade);
  const kinds = [...new Set(prompts.map((item) => item.kind))];
  const [prompt, setPrompt] = useState<SpeakPrompt | null>(null);
  const [turn, setTurn] = useState(0);
  const [mode, setMode] = useState<"pick" | "ready" | "talk" | "done">("pick");
  const [left, setLeft] = useState(0);
  const [rms, setRms] = useState(0);
  const [praise, setPraise] = useState("");
  const [tip, setTip] = useState("");
  const [url, setUrl] = useState("");
  const [measures, setMeasures] = useState<SpeakMeasures | null>(null);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [extra, setExtra] = useState<null | "pairs" | "listen">(null);
  const [pairAt, setPairAt] = useState(0);
  const [listenAt, setListenAt] = useState(0);
  const [stepAt, setStepAt] = useState(0);
  const limitRef = useRef(30);
  const [child, setChild] = useState(db.students[0]?.id ?? "child");
  const stopRef = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const held = useRef<{ blob: Blob; measures: SpeakMeasures; activity: string } | null>(null);
  const live = useRef({ consent: db.speakConsent, child });
  live.current = { consent: db.speakConsent, child };

  function persist(blob: Blob, scored: SpeakMeasures, activity: string, studentId: string) {
    const id = `spk-${studentId}-${activity}-${Date.now()}`;
    void saveClip(id, blob);
    update((current) => {
      const row = { id, studentId, activity, at: new Date().toISOString(), ...scored };
      const log = [...(current.speakLog ?? []), row];
      const mine = log.filter((item) => item.studentId === studentId && item.activity === activity).map((item) => item.id);
      const { drop } = keptClipIds(mine);
      drop.forEach((old) => void deleteClip(old));
      const gone = new Set(drop);
      return { ...current, speakConsent: true, speakLog: log.filter((item) => !gone.has(item.id)) };
    });
  }
  const bag = useRef<{ words: Word[]; frames: EarFrame[] }>({ words: [], frames: [] });

  function resetBag() {
    bag.current = { words: [], frames: [] };
  }

  useEffect(() => {
    const today = dayKey();
    update((current) => {
      const prev = current.speakStreak;
      const n = nextStreak(prev?.day, today, prev?.n ?? 0);
      if (prev?.day === today && prev.n === n) return current;
      return { ...current, speakStreak: { day: today, n } };
    });
  }, [update]);

  function choose(item: SpeakPrompt, seconds: number) {
    limitRef.current = seconds;
    setPrompt(item);
    resetBag();
    setTurn(0);
    setExtra(null);
    setMode("ready");
  }

  async function begin() {
    if (!prompt || mode === "talk" || busy.current) return;
    busy.current = true;
    const line = prompt.lines[turn];
    const heard = prompt.kind === "role" && line ? line[ui] : prompt.text[ui];
    if (prompt.kind === "role" || turn === 0) await speak(heard, speechLang);
    setMode("talk");
    setLeft(limitRef.current);
    let ear: Awaited<ReturnType<typeof openEar>> | null = null;
    const words: Word[] = [];
    try {
      ear = await openEar();
    } catch {
      setPraise("You started");
      setTip("Say a few words next time");
      setMode("done");
      busy.current = false;
      return;
    }
    const chunks: Blob[] = [];
    let rec: MediaRecorder | null = null;
    try {
      rec = new MediaRecorder(ear.stream);
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.start();
    } catch { rec = null; }
    let handle: { stop: () => void } | null = null;
    try { handle = startWebSpeech(speechLang, (next) => words.push(...next)); } catch { handle = null; }
    const started = Date.now();
    let halted = false;
    const timer = window.setInterval(() => {
      setRms(ear?.frames.at(-1)?.rms ?? 0);
      const remain = limitRef.current - Math.floor((Date.now() - started) / 1000);
      setLeft(Math.max(0, remain));
      if (remain <= 0) halt();
    }, 200);
    const halt = () => {
      if (halted) return;
      halted = true;
      window.clearInterval(timer);
      handle?.stop();
      const finish = (blob: Blob) => {
        ear?.stop();
        setRms(0);
        const nextUrl = URL.createObjectURL(blob);
        if (url) URL.revokeObjectURL(url);
        bag.current.words.push(...words);
        bag.current.frames.push(...(ear?.frames ?? []));
        const turns = prompt.kind === "role" ? Math.min(3, prompt.lines.length || 1) : 1;
        if (turn + 1 < turns) {
          setUrl(nextUrl);
          setTurn(turn + 1);
          setMode("ready");
          busy.current = false;
          return;
        }
        const scored = measureSpeaking({
          words: bag.current.words,
          frames: bag.current.frames,
          lang: speechLang,
          keys: prompt.keys,
          targets: prompt.targets,
          passage: prompt.kind === "retell" ? passageOf(prompt, speechLang, prompt.text[ui]) : undefined,
        });
        const note = feedback(scored, grade);
        setMeasures(scored);
        setPraise(note.praise);
        setTip(note.tip);
        setUrl(nextUrl);
        setMode("done");
        held.current = { blob, measures: scored, activity: prompt.kind };
        if (live.current.consent) persist(blob, scored, prompt.kind, live.current.child);
        busy.current = false;
      };
      if (!rec || rec.state === "inactive") finish(new Blob(chunks, { type: "audio/webm" }));
      else {
        rec.onstop = () => finish(new Blob(chunks, { type: rec?.mimeType || "audio/webm" }));
        rec.stop();
      }
    };
    stopRef.current = halt;
  }

  const childName = db.students.find((student) => student.id === child)?.name;
  const text = prompt ? prompt.text[ui] : "";
  const appLine = prompt?.lines[turn]?.[ui];

  return (
    <main data-testid="speak-screen">
      <Top title="Speaking (beta)" onBack={() => go("#/")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <p className="text-[16px]">{t("Browser speech recognition may send audio to the browser vendor.")}</p>
        {db.students.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            {db.students.map((student) => (
              <button key={student.id} type="button" className={`tap rounded-[10px] border-[1.5px] px-3 text-[16px] font-semibold ${child === student.id ? "border-indigo bg-indigo text-chalk" : "border-indigo text-indigo"}`} onClick={() => setChild(student.id)}>{student.name}</button>
            ))}
          </div>
        ) : null}
        {mode === "pick" && !extra ? (
          <>
            <p className="text-[18px] font-semibold">{childName ? t("{name}'s turn", { name: childName }) : null}{grade > 3 && db.speakStreak ? ` · ${db.speakStreak.n}` : ""}</p>
            <BigButton onClick={() => { const item = prompts[pickIndex(dayKey(), grade, prompts.length)]; if (item) choose(item, 300); }}>{t("Today's turn")}</BigButton>
            {db.students.length > 1 ? <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => { const i = db.students.findIndex((student) => student.id === child); setChild(db.students[(i + 1) % db.students.length].id); }}>{t("Next child")}</button> : null}
            <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => setExtra("pairs")}>{t("English sentences")}</button>
            <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => { setListenAt(0); setStepAt(0); setExtra("listen"); void speak(LISTEN[0][ui], ui === "en" ? "en" : ui); }}>{t("Listen and tap")}</button>
            {kinds.map((kind) => (
              <button key={kind} type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => { const item = prompts.find((row) => row.kind === kind); if (item) choose(item, item.sec); }}>
                {t(LABEL[kind])}
              </button>
            ))}
          </>
        ) : null}
        {extra === "pairs" ? (
          <PairCard
            home={(ui === "hi" ? HI_EN : KN_EN)[pairAt % 20].home}
            onHear={() => void speak((ui === "hi" ? HI_EN : KN_EN)[pairAt % 20].en, "en")}
            onRepeat={() => choose(pairPrompt((ui === "hi" ? HI_EN : KN_EN)[pairAt % 20].en), 20)}
            onNext={() => setPairAt(pairAt + 1)}
          />
        ) : null}
        {extra ? <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => setExtra(null)}>{t("Back")}</button> : null}
        {extra === "listen" ? (
          <div className="grid grid-cols-3 gap-2">
            {(["sun", "market", "school", "rain", "bus"] as const).map((name) => (
              <button key={name} type="button" className="tap grid min-h-12 place-items-center rounded-[10px] border-[1.5px] border-indigo" onClick={() => {
                const item = LISTEN[listenAt % LISTEN.length];
                if (name !== item.steps[stepAt]) { setStepAt(0); return; }
                if (stepAt + 1 >= item.steps.length) {
                  const next = (listenAt + 1) % LISTEN.length;
                  setListenAt(next);
                  setStepAt(0);
                  void speak(LISTEN[next][ui], ui === "en" ? "en" : ui);
                } else setStepAt(stepAt + 1);
              }}><Picture name={name} /></button>
            ))}
          </div>
        ) : null}
        {prompt && mode !== "pick" ? (
          <>
            {prompt.picture ? <Picture name={prompt.picture} /> : null}
            <h2 className="text-[18px] font-semibold">{t(LABEL[prompt.kind])}</h2>
            <p className="text-[16px]">{text}</p>
            {prompt.kind === "role" ? <p className="text-[16px]">{t("Turn {n} of 3", { n: turn + 1 })} · {t("App says")}: {appLine}</p> : null}
            {mode === "ready" ? <SpeakerButton onClick={() => void speak(prompt.kind === "role" && appLine ? appLine : text, speechLang)} /> : null}
            {mode === "talk" ? (
              <div>
                <div className="h-4 rounded bg-indigo/20"><div className="h-4 rounded bg-indigo" style={{ width: `${Math.min(100, rms * 400)}%` }} /></div>
                <p className="mt-2 text-[16px]">{left}</p>
              </div>
            ) : null}
            {mode === "done" ? (
              <>
                <p className="text-[18px] font-semibold">{t("Praise")}: {t(praise)}</p>
                <p className="text-[16px]">{t("One tip")}: {t(tip)}</p>
                {grade > 3 && measures ? <p className="text-[16px]">{t("Speaking (beta)")} · {measures.wpm} · {measures.differentWords}</p> : null}
                {prompt.kind === "debate" ? (
                  <div className="grid gap-2">
                    {PARTS.map((part) => (
                      <label key={part} className="flex min-h-12 items-center gap-2 text-[16px]">
                        <input type="checkbox" checked={!!ticks[part]} onChange={() => setTicks({ ...ticks, [part]: !ticks[part] })} />
                        {t(part)}
                      </label>
                    ))}
                  </div>
                ) : null}
                {url ? <button type="button" className="tap self-start rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo" onClick={() => {
                  const audio = new Audio(url);
                  if (!db.speakConsent) audio.onended = () => { URL.revokeObjectURL(url); setUrl(""); };
                  void audio.play();
                }}>{t("Play it back")}</button> : null}
                {db.speakConsent !== true ? (
                  <div className="grid gap-2">
                    <p className="text-[16px]">{t("Recordings stay on this device. You can delete them here.")}</p>
                    <button type="button" className="tap self-start rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo" onClick={() => { if (held.current) persist(held.current.blob, held.current.measures, held.current.activity, child); }}>{t("Save on this device")}</button>
                    <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => update((current) => ({ ...current, speakConsent: false }))}>{t("Don't save")}</button>
                  </div>
                ) : null}
                {prompt ? <ThenNow studentId={child} activity={prompt.kind} /> : null}
              </>
            ) : null}
            <BigButton onClick={() => {
              if (mode === "talk") stopRef.current?.();
              else if (mode === "done") { resetBag(); setTurn(0); setMeasures(null); setMode("ready"); }
              else void begin();
            }}>{mode === "talk" ? t("Stop") : mode === "done" ? t("Try again") : t("Start talking")}</BigButton>
            <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => { stopRef.current?.(); setPrompt(null); setMode("pick"); }}>{t("Back")}</button>
          </>
        ) : null}
        <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => {
          const ids = (db.speakLog ?? []).map((item) => item.id);
          ids.forEach((id) => void deleteClip(id));
          update((current) => ({ ...current, speakLog: [] }));
        }}>{t("Delete my recordings")}</button>
      </div>
    </main>
  );
}

function pairPrompt(en: string): SpeakPrompt {
  return { id: "pair", kind: "show", lo: 1, hi: 10, sec: 20, text: { en, hi: en, kn: en }, keys: [], targets: [], lines: [] };
}

function PairCard({ home, onHear, onRepeat, onNext }: { home: string; onHear: () => void; onRepeat: () => void; onNext: () => void }) {
  const { t } = useT();
  return (
    <div className="grid gap-2">
      <p className="text-[18px] font-semibold">{home}</p>
      <p className="text-[16px]">{t("Say this")}</p>
      <SpeakerButton onClick={onHear} label="Hear English" />
      <button type="button" className="tap self-start rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo" onClick={onRepeat}>{t("Start talking")}</button>
      <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={onNext}>{t("Next sentence")}</button>
    </div>
  );
}

function ThenNow({ studentId, activity }: { studentId: string; activity: string }) {
  const { db } = useStore();
  const { t } = useT();
  const mine = (db.speakLog ?? []).filter((item) => item.studentId === studentId && item.activity === activity);
  if (mine.length < 2) return null;
  const first = mine[0];
  const latest = mine[mine.length - 1];
  async function play(id: string) {
    const blob = await loadClip(id);
    if (blob) new Audio(URL.createObjectURL(blob)).play();
  }
  return (
    <div className="flex gap-2">
      <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo" onClick={() => void play(first.id)}>{t("Then")}</button>
      <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo" onClick={() => void play(latest.id)}>{t("Now")}</button>
    </div>
  );
}
