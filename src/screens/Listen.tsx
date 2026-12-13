import { useState } from "react";
import { go } from "../router";
import { effective, recount } from "../score/benchmark";
import { checkedToday, doubtful, pickToday } from "../score/day";
import { dayKey } from "../score/habit";
import { tagSounds } from "../score/notes";
import { loadClip } from "../speech/audioStore";
import { addNote, replaceAttempt } from "../storage";
import { addStrings, useT } from "../i18n";
import dayPack from "../strings/day";
import { useStore } from "../store";
import type { AlignedToken, Attempt } from "../types";
import { LEVEL_NAME } from "../types";
import { BigButton, Top, WisprField } from "../ui";

function playSlice(blob: Blob, start: number, end: number) {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  const begin = Math.max(0, start - 0.3);
  const stop = end + 0.3;
  audio.addEventListener("loadedmetadata", () => {
    audio.currentTime = begin;
    void audio.play();
  });
  audio.ontimeupdate = () => {
    if (audio.currentTime >= stop) {
      audio.pause();
      URL.revokeObjectURL(url);
    }
  };
}

addStrings(dayPack);
export function Listen() {
  const { db, update } = useStore();
  const { t } = useT();
  const day = dayKey();
  const five = pickToday(db, day);
  const checks = five.flatMap((s) => {
    const a = db.attempts.filter((x) => x.studentId === s.id && checkedToday(db, s.id, day)).sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
    return a ? [{ student: s, attempt: a }] : [];
  });
  const [i, setI] = useState(0);
  const [note, setNote] = useState("");
  const row = checks[i];
  function mark(attempt: Attempt, token: AlignedToken, status: "correct" | "skipped") {
    const alignment = attempt.alignment.map((item) => (item === token || (item.word === token.word && item.start === token.start) ? { ...item, teacherStatus: status } : item));
    update((cur) => replaceAttempt(cur, { ...attempt, alignment, quickChecked: true, ...recount(alignment, attempt.spanSec, effective) }));
  }
  return (
    <main className="pb-8">
      <Top title={t("One listen")} onBack={() => go("#/class")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        {!row ? <p className="text-[20px]">{t("Not checked yet")}</p> : (
          <article className="grid gap-3" data-testid="listen-card">
            <h2 className="text-[28px] font-bold" lang={row.student.lang}>{row.student.name}</h2>
            <p className="text-[18px]">{t(LEVEL_NAME[row.attempt.levelAssigned])}</p>
            <ul className="grid gap-2">
              {doubtful(row.attempt).map((token) => {
                const timed = row.attempt.audioId && token.start != null && token.end != null;
                return (
                  <li key={`${token.word}-${token.start}`} className="flex items-center justify-between gap-2">
                    <span className="text-[22px] font-semibold">{token.word}</span>
                    <span className="flex gap-2">
                      {timed ? (
                        <button type="button" className="tap rounded-[10px] border border-indigo px-2" aria-label={t("Hear it")} onClick={() => {
                          const id = row.attempt.audioId;
                          if (!id || token.start == null || token.end == null) return;
                          void loadClip(id).then((blob) => blob && playSlice(blob, token.start!, token.end!));
                        }}>▶</button>
                      ) : null}
                      <button type="button" className="tap rounded-[10px] bg-leaf px-3 text-chalk" aria-label={t("Heard this word")} onClick={() => mark(row.attempt, token, "correct")}>✓</button>
                      <button type="button" className="tap rounded-[10px] bg-indigo px-3 text-chalk" aria-label={t("Not this word")} onClick={() => mark(row.attempt, token, "skipped")}>✗</button>
                    </span>
                  </li>
                );
              })}
            </ul>
            <WisprField value={note} onChange={setNote} example="one note for this child" testId="listen-note" />
            <BigButton tone="paper" onClick={() => {
              if (!note.trim()) return;
              update((cur) => addNote(cur, { id: `note-${Date.now()}`, studentId: row.student.id, text: note.trim(), sounds: tagSounds(note), at: new Date().toISOString() }));
              setNote("");
            }}>{t("Save the note")}</BigButton>
            <BigButton onClick={() => (i + 1 < checks.length ? setI(i + 1) : go("#/mats"))}>{t("Next child")}</BigButton>
            <button type="button" className="text-left text-[16px] underline" onClick={() => go(`#/result/${row.attempt.id}`)}>{t("Open the full card")}</button>
          </article>
        )}
      </div>
    </main>
  );
}
