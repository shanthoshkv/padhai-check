import { useTri } from "../tri";
import { useEffect, useMemo, useRef, useState } from "react";
import { parentStats } from "../copy";
import { ReadAlong } from "../readalong";
import { tokenizePassage } from "../score/align";
import { startWebSpeech } from "../speech/stt";
import { STORIES, storyFor } from "../stories";
import type { Lang, Level, Word } from "../types";
import { go } from "../router";
import { speak } from "../speech/tts";
import { latestAttempt } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import { BigButton, IconHouse, SpeakerButton, Top, Stars, starCount } from "../ui";

export function Home() {
  const { db } = useStore();
  return (
    <main>
      <Top title="Who is reading?" onBack={() => go("#/")} />
      <div className="grid grid-cols-2 gap-3 pl-14 pr-4 py-4">
        {db.students.map((student) => (
          <button
            key={student.id}
            type="button"
            data-testid={`home-${student.id}`}
            className="tap rounded-[10px] border-[1.5px] border-indigo bg-white px-3 text-[22px] font-bold"
            lang={student.lang}
            onClick={() => {
              void speak(student.name, student.lang);
              go(`#/home/${student.id}`);
            }}
          >
            {student.name}
          </button>
        ))}
      </div>
    </main>
  );
}

/** Practice with no score: the highlight follows the child's voice, or walks along by itself when there is no mic/STT. */
function ReadWithMe({ lang, level, onBack }: { lang: Lang; level: Level | undefined; onBack: () => void }) {
  const { db } = useStore();
  const { t } = useT();
  const mine = STORIES.filter((x) => x.lang === lang);
  const [i, setI] = useState(() => Math.max(0, mine.indexOf(storyFor(lang, level))));
  const story = mine[i];
  const tokens = useMemo(() => tokenizePassage(story.text), [story]);
  const [phase, setPhase] = useState<"ready" | "run" | "done">("ready");
  const [words, setWords] = useState<Word[]>([]);
  const [interim, setInterim] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  function auto() {
    let k = 0;
    const id = window.setInterval(() => {
      k++;
      setWords(tokens.slice(0, k).map((tk, j) => ({ text: tk.word, start: j, end: j + 0.5, confidence: 1 })));
      if (k >= tokens.length) {
        window.clearInterval(id);
        window.setTimeout(() => setPhase("done"), 700);
      }
    }, 900); // gentle pace
    stop.current = () => window.clearInterval(id);
  }

  function begin() {
    stop.current();
    setWords([]);
    setInterim([]);
    setShown(false);
    setPhase("run");
    if (db.demoMode) return auto();
    try {
      const bag: Word[] = [];
      const h = startWebSpeech(lang, (w) => (bag.push(...w), setWords([...bag])), setInterim);
      stop.current = h.stop;
    } catch {
      auto(); // no speech recognition on this phone
    }
  }

  const finish = () => (stop.current(), setPhase("done"));

  if (phase === "run")
    return (
      <main className="flex h-[100dvh] flex-col px-4 pb-3 pt-4" data-testid="rwm-run">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ReadAlong text={story.text} lang={lang} words={words} interim={interim} variants={db.variants} />
        </div>
        <div className="shrink-0 pt-2">
          <BigButton tone="paper" onClick={finish}>{t("Back")}</BigButton>
        </div>
      </main>
    );
  return (
    <main className="pl-14 pr-4 py-6" data-testid="rwm">
      <button type="button" className="tap text-[20px] font-semibold text-indigo" onClick={onBack}>← {t("Back")}</button>
      <div className="mt-4 grid gap-3">
        <p className="text-center text-[80px] leading-none" aria-hidden="true">{story.pic}</p>
        <h1 className="text-center text-[28px] font-bold text-indigo" lang={lang}>{story.title}</h1>
        {phase === "done" ? (
          <>
            <p className="rounded-[10px] border-[1.5px] border-leaf px-3 py-2 text-[24px] font-bold text-leaf" data-testid="rwm-done">{t("Well done! You read the whole story.")}</p>
            <section className="rounded-[10px] border-[1.5px] border-indigo bg-white p-3" lang={lang}>
              <p className="text-[16px] font-semibold text-indigo">{t("Think about it")}</p>
              <p className="text-[22px]">{story.questions[0].prompt}</p>
              {shown ? <p className="mt-1 text-[22px] font-bold text-leaf"><span className="sr-only">{t("Answer")}: </span>{story.answer}</p> : null}
            </section>
            {shown ? null : <BigButton tone="paper" onClick={() => setShown(true)}>{t("Show answer")}</BigButton>}
            <BigButton onClick={begin}>{t("Read again")}</BigButton>
          </>
        ) : (
          <BigButton testId="rwm-start" onClick={begin}>{t("Start")}</BigButton>
        )}
        {mine.length > 1 ? (
          <BigButton tone="paper" onClick={() => (setI((i + 1) % mine.length), setPhase("ready"), setShown(false))}>{t("Another story")}</BigButton>
        ) : null}
      </div>
    </main>
  );
}

export function HomeStudent({ id }: { id: string }) {
  const { db } = useStore();
  const { t } = useT();
  const tr = useTri();
  const [rwm, setRwm] = useState(false);
  const student = db.students.find((item) => item.id === id);
  if (!student) return null;
  const stats = parentStats(student, db.attempts);
  const latest = latestAttempt(db, student.id);
  const since = localStorage.getItem(`sibling-${student.id}`);
  if (rwm) return <ReadWithMe lang={student.lang} level={latest?.levelAssigned} onBack={() => setRwm(false)} />;
  const sibling = Boolean(since && latest && !latest.unclear && latest.at > since);
  return (
    <main className="pl-14 pr-4 py-6" data-testid="home-student">
      <button type="button" className="tap text-[20px] font-semibold text-indigo" onClick={() => go("#/home")}>
        ← {tr("Everyone")}
      </button>
      <div className="mt-4 grid place-items-center gap-2 text-indigo">
        <IconHouse />
        <h1 className="text-center text-[40px] font-bold leading-tight" lang={student.lang}>
          {student.name}
        </h1>
        {latest ? <Stars count={starCount(latest.accuracy)} /> : null}
      </div>
      <div className="mt-6 grid gap-3">
        <BigButton testId="home-read" onClick={() => go(`#/test?home=${student.id}`)}>
          {tr("Read")}
        </BigButton>
        <BigButton testId="home-rwm" tone="paper" onClick={() => setRwm(true)}>
          {t("Read with me")}
        </BigButton>
        <BigButton
          testId="home-listen"
          tone="paper"
          onClick={() => {
            const level = latest?.levelAssigned ?? "words";
            const passage = db.passages.find((p) => p.lang === student.lang && p.level === level && !p.practice);
            // Listen first (for parents who cannot read the text), then hand over to the normal read flow.
            void (passage ? speak(passage.text, student.lang) : Promise.resolve()).then(() => go(`#/test?home=${student.id}`));
          }}
        >
          {t("Listen, then read")}
        </BigButton>
        <BigButton
          testId="home-sibling"
          tone="paper"
          onClick={() => {
            localStorage.setItem(`sibling-${student.id}`, new Date().toISOString());
            go(`#/test?home=${student.id}&sibling=1`);
          }}
        >
          {t("Sibling story time")}
        </BigButton>
        <BigButton tone="paper" onClick={() => go(`#/practice/${student.id}?child=1`)}>
          Practise
        </BigButton>
      </div>
      {sibling ? (
        <p data-testid="sibling-praise" className="mt-4 rounded-[10px] border-[1.5px] border-leaf px-3 py-2 text-[22px] font-bold text-leaf">
          {t("Great reading buddy! You read {n} words right for your little one.", { n: latest!.correctWords })}
        </p>
      ) : null}
      <section className="mt-6 rounded-[4px] bg-indigo px-4 py-5 text-chalk" data-testid="parent-line">
        <p className="text-[64px] font-bold leading-none">{stats.words}</p>
        <p className="mt-1 text-[28px] font-semibold">{stats.delta >= 0 ? `+${stats.delta}` : stats.delta}</p>
        <p className="mt-3 text-[22px] leading-snug" lang={student.lang}>
          {stats.text}
        </p>
        <p className="mt-2 text-[16px] text-chalk/80">{stats.english}</p>
        {latest?.unclear ? null : (
          <div className="mt-4">
            <SpeakerButton label="Hear it" onClick={() => void speak(stats.text, student.lang)} />
          </div>
        )}
      </section>
    </main>
  );
}
