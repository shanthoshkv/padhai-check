import { useState } from "react";
import { go } from "../router";
import { parseDiagnosis } from "../score/commands";
import { tagSounds } from "../score/notes";
import { effective, recount } from "../score/benchmark";
import { deleteClip, loadClip } from "../speech/audioStore";
import { addNote, replaceAttempt } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import type { AlignedToken, Attempt, TokenStatus } from "../types";
import { DIAGNOSIS_NAME, LEVEL_NAME } from "../types";
import { MissedWords, ParentVoiceNote } from "../coach";
import { BigButton, SpeakerButton, Top, WisprField, markClass } from "../ui";
import { speak } from "../speech/tts";

export function TeacherCard({ id }: { id: string }) {
  const { db, update } = useStore();
  const { t } = useT();
  const attempt = db.attempts.find((item) => item.id === id);
  const student = db.students.find((item) => item.id === attempt?.studentId);
  const passage = db.passages.find((item) => item.id === attempt?.passageId);
  const [note, setNote] = useState("");
  const [diagnosisText, setDiagnosisText] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [saved, setSaved] = useState("");
  const [clipGone, setClipGone] = useState(false);

  if (!attempt || !student || !passage) {
    return (
      <main>
        <Top title={t("Check")} onBack={() => go("#/class")} />
        <div className="grid gap-3 px-4 py-6">
          <p className="text-[20px]">{t("That check is not on this phone.")}</p>
          <BigButton onClick={() => go("#/class")}>{t("Back")}</BigButton>
        </div>
      </main>
    );
  }

  const missed = [...new Set(attempt.alignment.filter((token) => ["substituted", "skipped"].includes(effective(token))).map((token) => token.word))].slice(0, 6);
  const notes = db.notes.filter((item) => item.studentId === student.id);
  const retell = attempt.retell;
  const punct = `${attempt.punctuation.hit} of ${attempt.punctuation.total}`;

  function cycle(index: number) {
    if (!attempt) return;
    const token = attempt.alignment[index];
    const options = CYCLE.filter((status) => status !== token.status);
    const at = token.teacherStatus ? options.indexOf(token.teacherStatus) : -1;
    const teacherStatus = options[at + 1]; // past the end -> undefined = back to the machine's call
    const alignment = attempt.alignment.map((item, i) => (i === index ? { ...item, teacherStatus } : item));
    save({ ...attempt, alignment });
  }

  function save(next: Attempt) {
    update((current) => replaceAttempt(current, { ...next, ...recount(next.alignment, next.spanSec, effective) }));
  }

  function play() {
    if (attempt?.audioId) {
      void loadClip(attempt.audioId).then((blob) => {
        if (!blob) {
          playHead();
          return;
        }
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        void audio.play();
      });
      return;
    }
    playHead();
  }

  function playHead() {
    const heard = attempt!.alignment
      .map((token, index) => ({ token, index }))
      .filter((item) => item.token.start != null);
    if (!heard.length) return;
    const origin = heard[0].token.start ?? 0;
    heard.forEach((item) => {
      window.setTimeout(() => setActive(item.index), ((item.token.start ?? origin) - origin) * 1000);
    });
  }

  return (
    <main data-testid="teacher-card" className="pb-8">
      <Top title={student.name} onBack={() => go(`#/student/${student.id}`)} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        {attempt.unclear ? (
          <p className="text-[28px] font-bold">{t("Unclear audio — retest")}</p>
        ) : (
          <>
            <p className="-rotate-1 text-[24px] font-bold text-redpen">
              {attempt.diagnosis ? t(DIAGNOSIS_NAME[attempt.diagnosis]) : t("Check")} · {t("Reading level {x}", { x: t(LEVEL_NAME[attempt.levelAssigned]) })}
            </p>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label={t("Accuracy")} value={`${Math.round(attempt.accuracy * 100)}%`} />
              <Stat label="WCPM" value={`${Math.round(attempt.wcpm)}`} />
              <Stat label={t("Paused at punctuation")} value={punct} />
              <Stat
                label={t("Comprehension")}
                value={attempt.comprehension === null ? "—" : `${Math.round(attempt.comprehension * 100)}%`}
              />
              {retell == null ? null : <Stat label={t("Retell")} value={`${Math.round(retell * 100)}%`} />}
            </dl>
            {attempt.prosody ? (
              <div className="grid grid-cols-4 gap-2" data-testid="mfs">
                {(["expr", "phrasing", "smooth", "pace"] as const).map((key) => (
                  <label key={key} className="text-[14px] font-semibold">
                    {t(key === "expr" ? "Expression (beta)" : key === "phrasing" ? "Phrasing" : key === "smooth" ? "Smoothness" : "Pace")}
                    <input className="mt-1 w-full rounded border border-indigo px-1 text-[18px]" type="number" min={1} max={4} value={attempt.prosody?.teacher?.[key] ?? attempt.prosody?.mfs[key]} onChange={(event) => {
                      const value = Math.min(4, Math.max(1, Number(event.target.value) || 1));
                      update((current) => replaceAttempt(current, { ...attempt, prosody: { ...attempt.prosody!, teacher: { ...attempt.prosody?.teacher, [key]: value } } }));
                    }} />
                  </label>
                ))}
              </div>
            ) : null}
            <p className="text-[18px]">
              {attempt.style === "word" ? t("Word by word") : attempt.style === "phrase" ? t("In phrases") : t("Mixed pacing")}
              {" · "}
              {t("{n} hesitations", { n: attempt.hesitations })}
              {attempt.pitch === "none" ? "" : ` · ${t("Question pitch: {x}", { x: attempt.pitch })}`}
            </p>
          </>
        )}

        <div className="page flex flex-wrap items-baseline gap-x-1 text-[24px]" data-testid="passage-map">
          {attempt.alignment.map((token, index) => (
            <WordChip key={index} delay={Math.min(index * 70, 3000)} token={token} active={active === index} onClick={() => cycle(index)} />
          ))}
        </div>
        {attempt.unclear ? null : <MissedWords words={missed} lang={student.lang} />}
        <BigButton tone="paper" onClick={play}>
          {t("Play the reading")}
        </BigButton>
        {attempt.audioId && !clipGone ? (
          <BigButton
            tone="paper"
            onClick={() => {
              const audioId = attempt.audioId;
              if (!audioId) return;
              void deleteClip(audioId).then(() => {
                setClipGone(true);
                update((current) => replaceAttempt(current, { ...attempt, audioId: undefined }));
              });
            }}
          >
            {t("Delete this recording")}
          </BigButton>
        ) : null}

        <p className="text-[16px] text-ink/80">{t("Tap a word to correct it: heard it, different word, skipped, then back.")}</p>
        <BigButton
          tone={attempt.reviewed ? "leaf" : "paper"}
          onClick={() => update((current) => replaceAttempt(current, { ...attempt, reviewed: !attempt.reviewed }))}
        >
          {attempt.reviewed ? t("Checked every word (tap to undo)") : t("I checked every word")}
        </BigButton>

        <section className="grid gap-2">
          <h2 className="text-[22px] font-bold">{t("Set the diagnosis")}</h2>
          <WisprField
            value={diagnosisText}
            onChange={setDiagnosisText}
            example="This is speed, not decoding"
            testId="diagnosis-field"
          />
          <BigButton
            tone="paper"
            onClick={() => {
              const next = parseDiagnosis(diagnosisText);
              if (!next) {
                setSaved(t("Say decoding, speed, phrasing, or comprehension."));
                return;
              }
              update((current) =>
                replaceAttempt(current, { ...attempt, diagnosis: next, diagnosisLocked: true }),
              );
              setSaved(t("Diagnosis set to {x}", { x: t(DIAGNOSIS_NAME[next]) }));
              setDiagnosisText("");
            }}
          >
            {t("Save diagnosis")}
          </BigButton>
        </section>
        <section className="grid gap-2">
          <h2 className="text-[22px] font-bold">{t("Voice note")}</h2>
          <WisprField value={note} onChange={setNote} example="Ravi ba aur da mein confuse hota hai" testId="note-field" />
          <BigButton
            onClick={() => {
              const sounds = tagSounds(note);
              if (!note.trim()) return;
              update((current) =>
                addNote(current, {
                  id: `note-${Date.now()}`,
                  studentId: student.id,
                  text: note.trim(),
                  sounds,
                  at: new Date().toISOString(),
                }),
              );
              setSaved(sounds.length ? t("Tagged {x}", { x: sounds.join(", ") }) : t("Saved"));
              setNote("");
            }}
          >
            {t("Save note")}
          </BigButton>
          {saved ? <p className="text-[18px] text-leaf">{saved}</p> : null}
          {student.problemSounds.length ? (
            <p className="text-[18px]">{t("Sounds: {x}", { x: student.problemSounds.join(", ") })}</p>
          ) : null}
          <ul className="grid gap-2">
            {notes.map((item) => (
              <li key={item.id} className="text-[18px]">
                {item.text}
              </li>
            ))}
          </ul>
        </section>
        <SpeakerButton label="Hear the level" onClick={() => void speak(`${student.name}. ${LEVEL_NAME[attempt.levelAssigned]}.`, student.lang)} />
        {attempt.unclear ? null : <ParentVoiceNote name={student.name} lang={student.lang} word={missed[0]} />}
        <BigButton tone="indigo" onClick={() => go(`#/practice/${student.id}?mode=${attempt.diagnosis ?? "decoding"}`)}>
          Give practice
        </BigButton>
      </div>
    </main>
  );
}

const CYCLE: TokenStatus[] = ["correct", "substituted", "skipped"];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-rule py-2">
      <dt className="text-[15px] leading-tight text-ink/80">{label}</dt>
      <dd className="text-[28px] font-bold leading-none text-indigo">{value}</dd>
    </div>
  );
}

function WordChip({ token, active, onClick, delay }: { delay: number; token: AlignedToken; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w tap ${markClass(effective(token))} ${token.teacherStatus ? "underline decoration-double decoration-indigo" : ""} ${token.status === "unread" ? "opacity-50" : ""} ${active ? "bg-indigo/10" : ""}`}
      style={{ lineHeight: 1.2, animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      {token.hesitationBefore && token.status !== "unread" ? "⋯ " : ""}
      {token.word}
      {token.punct}
      {token.punct && token.pauseHit === false ? "⏸" : ""}
    </button>
  );
}
