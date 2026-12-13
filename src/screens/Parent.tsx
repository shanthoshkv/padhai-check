import { useState } from "react";
import { ProgressChart } from "../chart";
import { decodeParent } from "../parentlink";
import { translate } from "../i18n";
import { queryOf } from "../router";

export function Parent() {
  const [s] = useState(() => decodeParent(queryOf(location.hash).get("d") ?? ""));
  const tt = (en: string, v?: Record<string, string | number>) => translate(s?.l ?? "en", en, v);
  if (!s)
    return (
      <main className="grid gap-3 p-6">
        <h1 className="text-[28px] font-bold text-redpen">{tt("This link does not work")}</h1>
        <p className="text-[20px]">{tt("It may be cut short. Please ask the teacher to send it again.")}</p>
      </main>
    );
  const last = s.c[s.c.length - 1];
  return (
    <main className="grid gap-4 p-5" lang={s.l}>
      <h1 className="text-[30px] font-bold text-indigo">{tt("{n}'s reading", { n: s.n })}</h1>
      {last ? <p className="text-[22px]">{tt("Latest: {w} words a minute, {a}% right ({v})", { w: Math.round(last.w), a: last.a, v: tt(last.v) })}</p> : <p className="text-[22px]">{tt("No checks yet.")}</p>}
      <p className="text-[18px]">{s.s}</p>
      <ProgressChart points={s.c.map((c) => ({ at: c.d, wcpm: c.w, label: c.v }))} />
      <section className="rounded-[10px] border-[1.5px] border-leaf bg-chalk p-4">
        <h2 className="text-[22px] font-bold">{tt("What to practise at home")}</h2>
        <p className="mt-1 text-[20px]">{s.t}</p>
      </section>
    </main>
  );
}
