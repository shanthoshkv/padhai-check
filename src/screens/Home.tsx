import { parentStats } from "../copy";
import { go } from "../router";
import { speak } from "../speech/tts";
import { latestAttempt } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import { BigButton, IconHouse, SpeakerButton, Top } from "../ui";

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

export function HomeStudent({ id }: { id: string }) {
  const { db } = useStore();
  const { t } = useT();
  const student = db.students.find((item) => item.id === id);
  if (!student) return null;
  const stats = parentStats(student, db.attempts);
  const latest = latestAttempt(db, student.id);
  const since = localStorage.getItem(`sibling-${student.id}`);
  const sibling = Boolean(since && latest && !latest.unclear && latest.at > since);
  return (
    <main className="pl-14 pr-4 py-6" data-testid="home-student">
      <button type="button" className="tap text-[20px] font-semibold text-indigo" onClick={() => go("#/home")}>
        ← Everyone
      </button>
      <div className="mt-4 grid place-items-center gap-2 text-indigo">
        <IconHouse />
        <h1 className="text-center text-[40px] font-bold leading-tight" lang={student.lang}>
          {student.name}
        </h1>
      </div>
      <div className="mt-6 grid gap-3">
        <BigButton testId="home-read" onClick={() => go(`#/test?home=${student.id}`)}>
          Read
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
