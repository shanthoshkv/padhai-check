import { useEffect, useRef, useState } from "react";
import { go, type Route } from "./router";
import { useT } from "./i18n";
import { useStore } from "./store";
import { switchClass } from "./classes";
import { parentHash } from "./parentlink";
import type { DB } from "./types";

const KEY = "pc-tour";

/** Teacher -> child -> parent -> district story. `hash` is the route; the parent link is built live in parentHash. */
export const STEPS = [
  { hash: "#/class", title: "Teacher: who needs me today", body: "Children not heard this week come first. No mic needed here." },
  { hash: "#/test", title: "Child: a one-minute check", body: "The teacher says one line, the child reads, and the words light up. Demo readings play by themselves." },
  { hash: "#/student/ananya", title: "Progress: Ananya", body: "Ananya went from 18 to 62 words a minute, past NIPUN's target of 60. Hear Day 1 and today." },
  { hash: "#/parent", title: "Parent: a link in their language", body: "The teacher shares one link. The family sees progress and a tip in their own language. No app, no login." },
  { hash: "#/practice", title: "Practice: groups by need", body: "Children are grouped by what they need. Each group gets a sheet you can print." },
  { hash: "#/district?demo=1", title: "District: schools compared", body: "Schools side by side. Data-quality flags are prompts to ask, not blame. Open a school to reach a class." },
  { hash: "#/india", title: "India: state and district map", body: "Zoom from the whole country to one district. Press play to watch the time-lapse." },
] as const;

/** Index STEPS.length is the end card. */
export const clampStep = (i: number) => Math.min(Math.max(Number.isFinite(i) ? Math.trunc(i) : 0, 0), STEPS.length);

const tourParentHash = (db: DB) => parentHash(db, "ananya") ?? "#/parent";

const read = (): number | null => {
  const v = sessionStorage.getItem(KEY);
  return v === null ? null : clampStep(Number(v));
};

export function Tour({ route }: { route: Route }) {
  const { db, update } = useStore();
  const { t } = useT();
  const [step, setStep] = useState<number | null>(read);
  const card = useRef<HTMLElement>(null);

  const goTo = (i: number) => {
    const n = clampStep(i);
    sessionStorage.setItem(KEY, String(n));
    setStep(n);
    if (n < STEPS.length) go(STEPS[n].hash === "#/parent" ? tourParentHash(db) : STEPS[n].hash);
  };
  const exit = () => {
    sessionStorage.removeItem(KEY);
    setStep(null);
    go("#/");
  };

  // #/tour is the shareable entry point: start at step 1.
  useEffect(() => {
    if (route.name === "tour") {
      // the story uses Ravi and Ananya, who are in 3B
      if (db.demoMode) update((current) => switchClass(current, "3B"));
      goTo(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.name]);

  useEffect(() => {
    if (step === null) return;
    card.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exit();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === null) return null;
  const end = step >= STEPS.length;
  const cur = end ? null : STEPS[step];
  const btn = "tap rounded-[10px] border-[1.5px] border-indigo px-4 text-[17px] font-semibold";
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-16 z-50 flex justify-center p-2 sm:bottom-4 sm:justify-end sm:p-4">
      <section
        ref={card}
        tabIndex={-1}
        role="region"
        aria-label={t("Tour")}
        data-testid="tour-card"
        className="pointer-events-auto w-full max-w-[420px] rounded-[10px] border-[1.5px] border-indigo bg-paper p-4 text-ink shadow-lg outline-none"
      >
        <p className="text-[14px] font-semibold text-indigo">{end ? t("Done") : t("Step {n} of {m}", { n: step + 1, m: STEPS.length })}</p>
        <h2 className="mt-1 text-[20px] font-bold leading-tight">{t(cur ? cur.title : "That is the story")}</h2>
        <p className="mt-1 text-[17px] leading-snug">{t(cur ? cur.body : "Everything you saw runs on the phone. Demo data is synthetic.")}</p>
        {db.demoMode ? null : (
          <p className="mt-2 text-[15px] leading-snug text-red">{t("Demo mode is off, so these screens may be empty. Turn it on from the first screen.")}</p>
        )}
        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {[...STEPS, 0].map((_, i) => (
            <span key={i} className={`h-2 w-2 rounded-full ${i === step ? "bg-indigo" : "bg-ink/25"}`} />
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" className={`${btn} text-indigo`} disabled={step === 0} onClick={() => goTo(step - 1)}>
            {t("Back")}
          </button>
          {end ? null : (
            <button type="button" className={`${btn} bg-indigo text-chalk`} onClick={() => goTo(step + 1)}>
              {t("Next")}
            </button>
          )}
          <button type="button" className={`${btn} ml-auto text-indigo`} onClick={exit}>
            {end ? t("Done") : t("Exit tour")}
          </button>
        </div>
      </section>
    </div>
  );
}
