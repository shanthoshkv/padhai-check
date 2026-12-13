import { useState } from "react";
import { ProgressChart } from "../chart";
import { decodeParent, expiredParent } from "../parentlink";
import { speak } from "../speech/tts";
import { IconSpeaker } from "../ui";
import { translate } from "../i18n";
import { queryOf } from "../router";
import type { Lang } from "../types";

/** Play one pre-recorded clip; false if it is missing or fails, so the caller can fall back to speechSynthesis. */
function playClip(url: string): Promise<boolean> {
  return new Promise((ok) => {
    const a = new Audio(url);
    a.onended = () => ok(true);
    a.onerror = () => ok(false);
    a.play().catch(() => ok(false));
  });
}

async function speakMessage(l: Lang, tt: (en: string) => string, word: string | undefined) {
  const clip = async (name: string, text: string) => {
    if (!(await playClip(`${import.meta.env.BASE_URL}audio/parent/${l}-${name}.mp3`))) await speak(text, l);
  };
  await clip("today", tt("Your child read today."));
  await clip("ten", tt("Please listen to them read for ten minutes at home."));
  if (!word) return;
  await clip("word", tt("Practise this word together:"));
  await speak(word, l); // variable part: no clip
}

export function Parent() {
  const [d] = useState(() => queryOf(location.hash).get("d") ?? "");
  const [s] = useState(() => decodeParent(d));
  const tt = (en: string, v?: Record<string, string | number>) => translate(s?.l ?? "en", en, v);
  const gone = s ? null : expiredParent(d);
  if (gone) {
    const l = gone.l;
    return (
      <main className="grid gap-3 p-6" lang={l} data-testid="parent-expired">
        <h1 className="text-[28px] font-bold text-redpen">{translate(l, "This link has expired")}</h1>
        <p className="text-[20px]">{translate(l, "This link has expired. Please ask the teacher for a new one.")}</p>
      </main>
    );
  }
  if (!s)
    return (
      <main className="grid gap-3 p-6">
        <h1 className="text-[28px] font-bold text-redpen">{tt("This link does not work")}</h1>
        <p className="text-[20px]">{tt("It may be cut short. Please ask the teacher to send it again.")}</p>
      </main>
    );
  const last = s.c[s.c.length - 1];
  const word = s.t.match(/"([^"]+)"/)?.[1];
  return (
    <main className="grid gap-4 p-5" lang={s.l}>
      <h1 className="text-[30px] font-bold text-indigo">{tt("{n}'s reading", { n: s.n })}</h1>
      {last ? <p className="text-[22px]">{tt("Latest: {w} words a minute, {a}% right ({v})", { w: Math.round(last.w), a: last.a, v: tt(last.v) })}</p> : <p className="text-[22px]">{tt("No checks yet.")}</p>}
      {typeof s.nw === "number" ? <p className="text-[20px]">{tt("New words this week: {n}", { n: s.nw })}</p> : null}
      <p className="text-[18px]">{s.s}</p>
      <ProgressChart points={s.c.map((c) => ({ at: c.d, wcpm: c.w, label: c.v }))} />
      <section className="rounded-[10px] border-[1.5px] border-leaf bg-chalk p-4">
        <h2 className="text-[22px] font-bold">{tt("What to practise at home")}</h2>
        <p className="mt-1 text-[20px]">{s.t}</p>
        <div className="mt-3">
          <button type="button" onClick={() => void speakMessage(s.l, tt, word)} className="tap inline-flex items-center gap-2 rounded-[10px] border-[1.5px] border-indigo px-4 text-[18px] font-semibold text-indigo">
            <IconSpeaker /> {tt("Hear the message")}
          </button>
        </div>
      </section>
    </main>
  );
}
