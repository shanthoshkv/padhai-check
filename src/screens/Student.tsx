import { useRef, useState } from "react";
import { READ_LANGS } from "../langs";
import type { Student as StudentT } from "../types";
import { ProgressChart } from "../chart";
import { shareCard } from "../share";
import { loadClip } from "../speech/audioStore";
import { speak, stopSpeaking } from "../speech/tts";
import type { Attempt, Lang } from "../types";
import { aserLine, gradeTarget, nipunTarget } from "../score/aser";
import { addStrings, useT } from "../i18n";
import { classMedianGrowth, termGrowth, weeklyPlan } from "../score/goals";
import { parentHash } from "../parentlink";
import { go } from "../router";
import { latestCheck } from "../storage";
import { useStore } from "../store";
import speakPack from "../strings/speak";
import { PdfReport } from "./PdfReport";
import { useTri } from "../tri";

addStrings(speakPack);
import { DIAGNOSIS_NAME, LEVEL_NAME } from "../types";
import { BigButton, Mark, Top } from "../ui";
import { passport } from "../score/passport";
import { parseNote } from "../score/notes";
import { listenOnce } from "../speech/stt";

function HearProgress({ first, last, text, lang }: { first: Attempt; last: Attempt; text: string; lang: Lang }) {
  const { t } = useT();
  const [busy, setBusy] = useState("");
  const stop = useRef<() => void>(() => {});
  const playOne = async (a: Attempt) => {
    const blob = a.audioId ? await loadClip(a.audioId).catch(() => undefined) : undefined;
    await new Promise<void>((done) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const au = new Audio(url);
        const end = () => (URL.revokeObjectURL(url), done());
        au.onended = end;
        au.onerror = end;
        stop.current = () => (au.pause(), end());
        void au.play().catch(end);
      } else {
        let settled = false;
        const doneOnce = () => { if (!settled) { settled = true; done(); } };
        stop.current = () => { stopSpeaking(); doneOnce(); };
        void speak(text, lang, Math.min(1.6, Math.max(0.4, a.wcpm / 80))).then(doneOnce);
      }
    });
  };
  const run = async (list: [string, Attempt][]) => {
    stop.current();
    for (const [name, a] of list) {
      setBusy(name);
      await playOne(a);
    }
    setBusy("");
  };
  const gain = Math.round(last.wcpm - first.wcpm);
  const col = (name: string, a: Attempt) => (
    <div>
      <p className="text-[16px] font-semibold">{t(name)}{busy === name ? " ▶" : ""}</p>
      <p className="text-[16px]">{new Date(a.at).toLocaleDateString()} · {Math.round(a.wcpm)} WCPM</p>
      {a.audioId ? null : <p className="text-[14px] text-redpen">{t("simulated voice (no recording saved)")}</p>}
    </div>
  );
  return (
    <section data-testid="hear-progress" className="rounded-[10px] border-[1.5px] border-indigo px-3 py-2">
      <h2 className="text-[22px] font-bold">{t("Hear the progress")}</h2>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {col("Day 1", first)}
        {col("Today", last)}
      </div>
      <p className="mt-1 text-[18px] font-bold text-leaf">{gain >= 0 ? "+" : ""}{gain} WCPM</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <BigButton tone="paper" onClick={() => void run([["Day 1", first]])}>{t("Day 1")}</BigButton>
        <BigButton tone="paper" onClick={() => void run([["Today", last]])}>{t("Today")}</BigButton>
        <BigButton onClick={() => void run([["Day 1", first], ["Today", last]])}>{t("Play both")}</BigButton>
      </div>
    </section>
  );
}

function Passport({ checks, grade, name, mastered }: { checks: Attempt[]; grade?: number; name: string; mastered: number }) {
  const { t } = useT();
  const stamps = passport(checks, grade, mastered);
  return (
    <section data-testid="passport">
      <h2 className="text-[22px] font-bold">{t("Reading passport")} · {name}</h2>
      <p className="text-[18px]">{t("Words mastered: {n}", { n: mastered })}</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {stamps.map((s, i) => (
          <div
            key={s.id}
            className={`grid min-h-[84px] place-items-center rounded-[10px] border-[3px] p-1 text-center ${s.at ? "border-redpen text-redpen" : "border-dashed border-indigo/25 text-indigo/30"}`}
            style={s.at ? { transform: `rotate(${(i % 3) * 3 - 3}deg)` } : undefined}
          >
            <span className="text-[16px] font-bold leading-tight">{t(s.label)}</span>
            {s.at ? <span className="text-[14px]">{new Date(s.at).toLocaleDateString()}</span> : null}
          </div>
        ))}
      </div>
      <div className="no-print mt-2">
        <BigButton tone="paper" onClick={() => window.print()}>{t("Print passport")}</BigButton>
      </div>
    </section>
  );
}

function VoiceNotes({ student }: { student: StudentT }) {
  const { db, update } = useStore();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const notes = db.notes.filter((n) => n.studentId === student.id);
  const add = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const { sounds } = parseNote(clean, student.problemSounds);
    update((cur) => ({ ...cur, notes: [...cur.notes, { id: `note-${Date.now()}`, studentId: student.id, text: clean, sounds, at: new Date().toISOString() }] }));
    setTyped("");
  };
  const hasMic = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices);
  const addSound = (s: string) =>
    update((cur) => ({ ...cur, students: cur.students.map((x) => (x.id === student.id && !x.problemSounds.includes(s) ? { ...x, problemSounds: [...x.problemSounds, s] } : x)) }));
  return (
    <section data-testid="voice-notes">
      <h2 className="text-[22px] font-bold">{t("Notes")}</h2>
      <div className="no-print mt-2 grid gap-2">
        {hasMic ? (
          <BigButton
            tone="paper"
            onClick={() => {
              setBusy(true);
              void listenOnce(student.lang, 12000).then((text) => (setBusy(false), add(text)));
            }}
          >
            {busy ? t("Listening...") : t("Add a voice note")}
          </BigButton>
        ) : null}
        <div className="flex gap-2">
          <input className="w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink" placeholder={t("Type a note")} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-[18px] font-semibold" onClick={() => add(typed)}>{t("Save")}</button>
        </div>
      </div>
      <ul className="mt-2 grid gap-2">
        {notes.map((note) => {
          const { tags, sounds } = parseNote(note.text, student.problemSounds);
          const offer = sounds.filter((s) => !student.problemSounds.includes(s));
          return (
            <li key={note.id} className="text-[18px]">
              {note.text}
              <span className="block text-[14px] text-ink/60">{new Date(note.at).toLocaleDateString()}</span>
              {tags.length ? (
                <span className="mt-1 flex flex-wrap gap-1">
                  {tags.map((g) => <span key={g} className="rounded-full border border-indigo/40 px-2 text-[14px]">{g}</span>)}
                </span>
              ) : null}
              {offer.map((s) => (
                <button key={s} type="button" className="no-print tap mr-2 text-[16px] font-semibold text-indigo" onClick={() => addSound(s)}>+ {t("add to problem sounds")}: {s}</button>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Student({ id }: { id: string }) {
  const { db, update } = useStore();
  const { t } = useT();
  const [pdf, setPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const tr = useTri();
  const student = db.students.find((item) => item.id === id);
  if (!student) return null;
  const attempts = db.attempts
    .filter((attempt) => attempt.studentId === id)
    .sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const latest = latestCheck(db, id);
  const practices = db.practices.filter((item) => item.studentId === id);
  const checks = attempts.filter((a) => a.source !== "practice" && !a.unclear).reverse();
  const shareLink = () => `${location.origin}${location.pathname}${parentHash(db, id)}`;
  const grade = db.passages.find((passage) => passage.id === latest?.passageId)?.grade ?? db.meta?.grade ?? 1;
  const target = gradeTarget(grade, student.lang);
  const grew = termGrowth(student, db.attempts);
  const median = classMedianGrowth(db);
  const mastered = (db.cards ?? []).filter((card) => card.studentId === id && card.box >= 5).length;
  const planLabel: Record<string, string> = { reading: "Read a passage", echo: "Echo a sentence", vocab: "Word practice", prep: "Exam practice", speak: "Speaking practice" };
  return (
    <main>
      <Top title={student.name} onBack={() => go("#/class")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <p className="text-[20px] leading-snug">
          {latest?.diagnosis ? t(DIAGNOSIS_NAME[latest.diagnosis]) : t("No check yet")}
          {latest ? ` · ${t(LEVEL_NAME[latest.levelAssigned])} · ${Math.round(latest.wcpm)} WCPM` : ""}
        </p>
        {latest && !latest.unclear ? <p className="text-[18px]">{aserLine(latest.levelAssigned, latest.accuracy, latest.wcpm)}</p> : null}
        <p className="text-[18px]">{t("Grade {n} target: {x} WCPM", { n: grade, x: target.wcpm })}</p>
        {grew != null ? <p className="text-[18px]">{t("Grew {n} WCPM this term", { n: Math.round(grew) })} · {t("Class median: {n}", { n: Math.round(median) })}</p> : null}
        <p className="text-[16px]">{weeklyPlan(student, db).map((session) => t(planLabel[session.kind])).join(" · ")}</p>
        {student.problemSounds.length ? <p className="text-[18px]">{t("Sounds: {x}", { x: student.problemSounds.join(", ") })}</p> : null}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Reading language")} data-testid="read-lang">
          <span className="text-[16px] font-semibold">{t("Reading language")}</span>
          {READ_LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={l.id}
              aria-pressed={student.lang === l.id}
              className={`tap rounded-[10px] border-[1.5px] px-3 text-[16px] font-semibold ${student.lang === l.id ? "border-indigo bg-indigo text-chalk" : "border-indigo/40 text-indigo"}`}
              onClick={() => update((d) => ({ ...d, students: d.students.map((s) => (s.id === student.id ? { ...s, lang: l.id } : s)) }))}
            >
              {l.label}
            </button>
          ))}
        </div>
        <BigButton onClick={() => go("#/test")}>{t("New check")}</BigButton>
        <BigButton tone="paper" onClick={() => go(`#/practice/${student.id}`)}>
          {t("Practise")}
        </BigButton>
        {latest && latest.passageId !== "manual" ? (
          <BigButton tone="paper" onClick={() => go(`#/result/${latest.id}`)}>
            {t("Latest teacher card")}
          </BigButton>
        ) : null}
        {checks.length ? (
          <section>
            <h2 className="text-[22px] font-bold">{t("Progress")}</h2>
            <ProgressChart points={checks.map((a) => ({ at: a.at, wcpm: a.wcpm, label: t(LEVEL_NAME[a.levelAssigned]) }))} target={nipunTarget(db.meta?.grade)} average={(() => { const v = db.students.map((s) => latestCheck(db, s.id)?.wcpm).filter((w): w is number => w !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; })()} />
            <div className="mt-2 grid gap-2">
              <BigButton tone="paper" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${student.name.split(" ")[0]}'s reading progress: ${shareLink()}`)}`, "_blank")}>
                {t("Share with parent (WhatsApp)")}
              </BigButton>
              <BigButton tone="paper" onClick={() => void navigator.clipboard?.writeText(shareLink()).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); })}>
                {copied ? tr("Copied ✓") : t("Copy parent link")}
              </BigButton>
              <BigButton
                tone="paper"
                onClick={() => {
                  const f = checks[0];
                  const l = checks[checks.length - 1];
                  const name = student.name.split(" ")[0];
                  void shareCard({
                    title: t("{x}'s reading progress", { x: name }),
                    subtitle: t("Padhai Check"),
                    big: `${Math.round(l.wcpm)}`,
                    bigLabel: t("words a minute now"),
                    rows: [
                      [t("First check"), `${Math.round(f.wcpm)} WCPM`],
                      [t("Now"), `${Math.round(l.wcpm)} WCPM`],
                      [t("Level"), t(LEVEL_NAME[l.levelAssigned])],
                      [t("NIPUN target"), `${nipunTarget(db.meta?.grade)} WCPM`],
                    ],
                    footer: new Date(l.at).toLocaleDateString(),
                    fileName: `progress-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`,
                  });
                }}
              >
                {t("Share progress card")}
              </BigButton>
            </div>
          </section>
        ) : null}
        {checks.length > 1 ? (
          <HearProgress
            first={checks[0]}
            last={checks[checks.length - 1]}
            text={db.passages.find((p) => p.id === checks[0].passageId)?.text ?? ""}
            lang={student.lang}
          />
        ) : null}
        <section>
          <h2 className="text-[22px] font-bold">{t("Checks")}</h2>
          <ul className="mt-2">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="row">
                <span className="gutter">
                  <Mark kind={attempt.unclear ? "no" : "ok"} />
                </span>
                <button type="button" className="tap w-full py-1 text-left" disabled={attempt.passageId === "manual"} onClick={() => go(`#/result/${attempt.id}`)}>
                  <span className="block text-[18px] font-semibold">
                    {attempt.source === "practice" ? t("Practice · ") : ""}
                    {new Date(attempt.at).toLocaleDateString()} · {attempt.unclear ? t("Unclear audio") : `${Math.round(attempt.wcpm)} WCPM`}
                  </span>
                  <span className="block text-[16px]">{attempt.diagnosis ? t(DIAGNOSIS_NAME[attempt.diagnosis]) : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        {practices.length ? (
          <section>
            <h2 className="text-[22px] font-bold">{t("Practice")}</h2>
            <ul className="mt-2">
              {practices.map((item) => (
                <li key={item.id} className="row flex items-center text-[18px]">
                  {t(DIAGNOSIS_NAME[item.mode])} · {item.summary}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <BigButton tone="paper" onClick={() => go(`#/prep?student=${student.id}`)}>{t("Exam practice")}</BigButton>
        <div className="no-print">
          <BigButton tone="paper" onClick={() => setPdf(true)}>Print report for parent meeting</BigButton>
          {pdf ? <PdfReport db={db} what={{ kind: "student", id: student.id }} onDone={() => setPdf(false)} /> : null}
        </div>
        <Passport checks={checks} grade={db.meta?.grade} name={student.name.split(" ")[0]} mastered={mastered} />
        <VoiceNotes student={student} />
      </div>
    </main>
  );
}
