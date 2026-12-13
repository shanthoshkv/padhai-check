import { useState } from "react";
import { go } from "../router";
import { matsFor } from "../score/mats";
import { addStrings, useT } from "../i18n";
import dayPack from "../strings/day";
import { useStore } from "../store";
import { DIAGNOSIS_NAME } from "../types";
import { BigButton, Top } from "../ui";

addStrings(dayPack);
export function Mats() {
  const { db } = useStore();
  const { t } = useT();
  const mats = matsFor(db);
  const [i, setI] = useState(0);
  const [kids, setKids] = useState(false);
  const mat = mats[i];
  return (
    <main className="min-h-screen">
      <Top title={t("Three mats")} onBack={() => go("#/class")} />
      {!mat ? <p className="pl-14 pr-4 text-[20px]">{t("Not checked yet")}</p> : (
        <section className="grid min-h-[70vh] content-center gap-4 px-4 py-6 text-center" data-testid="mat">
          <p className="text-[20px] font-semibold text-indigo">{i + 1} / {mats.length}</p>
          <h2 className="text-[48px] font-bold leading-none">{t(mat.animal)}</h2>
          {kids ? null : <p className="text-[16px]">{t(DIAGNOSIS_NAME[mat.diagnosis])}</p>}
          <ul className="text-[28px] font-semibold leading-snug">
            {mat.students.map((s) => <li key={s.id} lang={s.lang}>{s.name}</li>)}
          </ul>
          <ol className="mx-auto grid max-w-md gap-2 text-left text-[20px]">
            {mat.plan.map((step) => <li key={step}>{step}</li>)}
          </ol>
          {mat.leader && !kids ? <p className="text-[18px]">{t("Mat leader: {n}", { n: mat.leader.name })}</p> : null}
          <BigButton onClick={() => go(`#/practice/${(mat.leader ?? mat.students[0]).id}?mode=${mat.diagnosis}`)}>{t("Practice on this mat")}</BigButton>
          <button type="button" className="text-[16px] underline" onClick={() => setKids((v) => !v)}>{kids ? t("Show the need") : t("Children can see this")}</button>
          <BigButton tone="paper" onClick={() => (i + 1 < mats.length ? setI(i + 1) : go("#/news"))}>{t("Next mat")}</BigButton>
        </section>
      )}
    </main>
  );
}
