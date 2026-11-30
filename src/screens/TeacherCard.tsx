import { useState } from "react";
import { go } from "../router";
import { parseDiagnosis } from "../score/commands";
import { tagSounds } from "../score/notes";
import { applyOverride } from "../score/diagnose";
import { deleteClip, loadClip } from "../speech/audioStore";
import { addNote, replaceAttempt } from "../storage";
import { useStore } from "../store";
import type { AlignedToken } from "../types";
import { DIAGNOSIS_NAME, LEVEL_NAME } from "../types";
import { BigButton, SpeakerButton, Top, WisprField } from "../ui";
import { speak } from "../speech/tts";

export function TeacherCard({ id }: { id: string }) {
  const { db, update } = useStore();
  const attempt = db.attempts.find((item) => item.id === id);
  const student = db.students.find((item) => item.id === attempt?.studentId);
  const passage = db.passages.find((item) => item.id === attempt?.passageId);
  const [pick, setPick] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [diagnosisText, setDiagnosisText] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [saved, setSaved] = useState("");
  const [clipGone, setClipGone] = useState(false);

  if (!attempt || !student || !passage) {
    return (
      <main>
        <Top title="Check" onBack={() => go("#/class")} />
        <p className="px-4 py-6 text-[20px]">That check is not on this phone.</p>
      </main>
    );
  }

  const notes = db.notes.filter((item) => item.studentId === student.id);
  const punct = `${attempt.punctuation.hit} of ${attempt.punctuation.total}`;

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
      <div className="grid gap-4 px-4 py-4">
        {attempt.unclear ? (
          <p className="text-[28px] font-bold">Unclear audio — retest</p>
        ) : (
          <>
            <p className="text-[18px] font-semibold text-indigo">
              {attempt.diagnosis ? DIAGNOSIS_NAME[attempt.diagnosis] : "Check"} · Reading level {LEVEL_NAME[attempt.levelAssigned]}
            </p>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Accuracy" value={`${Math.round(attempt.accuracy * 100)}%`} />
              <Stat label="WCPM" value={`${Math.round(attempt.wcpm)}`} />
              <Stat label="Paused at punctuation" value={punct} />
              <Stat
                label="Comprehension"
                value={attempt.comprehension === null ? "—" : `${Math.round(attempt.comprehension * 100)}%`}
              />
            </dl>
            <p className="text-[18px]">
              {attempt.style === "word" ? "Word by word" : attempt.style === "phrase" ? "In phrases" : "Mixed pacing"}
              {" · "}
              {attempt.hesitations} hesitations
              {attempt.pitch === "none" ? "" : ` · Question pitch: ${attempt.pitch}`}
            </p>
          </>
        )}

        <div className="flex flex-wrap gap-2" data-testid="passage-map">
          {attempt.alignment.map((token, index) => (
            <WordChip key={index} token={token} active={active === index} onClick={() => setPick(index)} />
          ))}
        </div>
        <BigButton tone="paper" onClick={play}>
          Play the reading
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
            Delete this recording
          </BigButton>
        ) : null}

        {pick !== null && attempt.alignment[pick] ? (
          <div className="grid gap-2 rounded-3xl bg-white p-3">
            <p className="text-[20px] font-semibold" lang={student.lang}>
              {attempt.alignment[pick].word}
            </p>
            <BigButton
              tone="leaf"
              onClick={() => update((current) => replaceAttempt(current, applyOverride(attempt, pick, "correct", passage)))}
            >
              Heard it
            </BigButton>
            <BigButton
              tone="paper"
              onClick={() => update((current) => replaceAttempt(current, applyOverride(attempt, pick, "skipped", passage)))}
            >
              Skipped
            </BigButton>
            <BigButton
              tone="marigold"
              onClick={() => update((current) => replaceAttempt(current, applyOverride(attempt, pick, "substituted", passage)))}
            >
              A different word
            </BigButton>
          </div>
        ) : null}

        <section className="grid gap-2">
          <h2 className="text-[22px] font-bold">Set the diagnosis</h2>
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
                setSaved("Say decoding, speed, phrasing, or comprehension.");
                return;
              }
              update((current) =>
                replaceAttempt(current, { ...attempt, diagnosis: next, diagnosisLocked: true }),
              );
              setSaved(`Diagnosis set to ${DIAGNOSIS_NAME[next]}`);
              setDiagnosisText("");
            }}
          >
            Save diagnosis
          </BigButton>
        </section>
        <section className="grid gap-2">
          <h2 className="text-[22px] font-bold">Voice note</h2>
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
              setSaved(sounds.length ? `Tagged ${sounds.join(", ")}` : "Saved");
              setNote("");
            }}
          >
            Save note
          </BigButton>
          {saved ? <p className="text-[18px] text-leaf">{saved}</p> : null}
          {student.problemSounds.length ? (
            <p className="text-[18px]">Sounds: {student.problemSounds.join(", ")}</p>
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
        <BigButton tone="marigold" onClick={() => go(`#/practice/${student.id}?mode=${attempt.diagnosis ?? "decoding"}`)}>
          Give practice
        </BigButton>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white px-3 py-3">
      <dt className="text-[16px] leading-tight">{label}</dt>
      <dd className="text-[28px] font-bold leading-none text-indigo">{value}</dd>
    </div>
  );
}

function WordChip({ token, active, onClick }: { token: AlignedToken; active: boolean; onClick: () => void }) {
  const mark =
    token.status === "substituted"
      ? "underline decoration-indigo decoration-2"
      : token.status === "skipped"
        ? "underline decoration-dotted"
        : token.status === "unread"
          ? "opacity-40"
          : "";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tap rounded-2xl px-3 text-[20px] ${mark} ${active ? "bg-marigold" : "bg-white"}`}
    >
      {token.hesitationBefore && token.status !== "unread" ? "⋯ " : ""}
      {token.word}
      {token.status === "selfCorrected" ? "↩" : ""}
      {token.punct}
      {token.punct && token.pauseHit === false ? "⏸" : ""}
    </button>
  );
}
