import { useState } from "react";
import { go } from "../router";
import { deepLink, dikshaLink, suggestNext } from "../score/curriculum";
import { useT } from "../i18n";
import { useStore } from "../store";
import type { Lang, Passage } from "../types";
import { LEVELS, LEVEL_NAME } from "../types";
import { Top } from "../ui";

const LANGS: { id: Lang; label: string }[] = [
  { id: "kn", label: "ಕನ್ನಡ" },
  { id: "hi", label: "हिन्दी" },
  { id: "en", label: "English" },
];
const GRADES = [1, 2, 3, 4, 5];

export function DikshaLinks({ p }: { p: Passage }) {
  const { t } = useT();
  const url = deepLink(p, location.origin + location.pathname);
  return (
    <div className="grid gap-0.5 text-[15px]">
      <a className="text-indigo underline" href={dikshaLink(p)} target="_blank" rel="noreferrer">{t("Open on DIKSHA")}</a>
      <label className="text-ink/70">{t("Print this as a QR in the textbook")}
        <input readOnly className="block w-full border border-rule bg-transparent px-1 text-ink" value={url} onFocus={(e) => e.currentTarget.select()} onClick={() => navigator.clipboard?.writeText(url)} />
      </label>
    </div>
  );
}

export function Curriculum() {
  const { db } = useStore();
  const { t } = useT();
  const [lang, setLang] = useState<Lang>("kn");
  const pool = db.passages.filter((p) => p.lang === lang && !p.practice);
  const untagged = pool.filter((p) => !p.grade);

  return (
    <main>
      <Top title={t("Syllabus map")} onBack={() => go("#/class")} />
      <div className="grid gap-4 py-4 pl-14 pr-4">
        <div className="flex gap-2">
          {LANGS.map((l) => (
            <button key={l.id} type="button" className={`tap rounded-[10px] border-[1.5px] px-4 text-[18px] font-semibold ${lang === l.id ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[16px]">
            <thead>
              <tr>
                <th className="border border-rule p-2 text-left">{t("Grade")}</th>
                {LEVELS.map((lv) => <th key={lv} className="border border-rule p-2 text-left">{t(LEVEL_NAME[lv])}</th>)}
              </tr>
            </thead>
            <tbody>
              {GRADES.map((g) => (
                <tr key={g}>
                  <th className="border border-rule p-2 text-left">{g}</th>
                  {LEVELS.map((lv) => (
                    <td key={lv} className="border border-rule p-2 align-top" lang={lang}>
                      {pool.filter((p) => p.grade === g && p.level === lv).map((p) => (
                        <div key={p.id} className="mb-2"><div>{p.chapter ? `${p.chapter}: ` : ""}{p.title}</div><DikshaLinks p={p} /></div>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {untagged.length ? <p className="mt-1 text-[15px] text-ink/70">{t("No grade yet: {x}", { x: untagged.map((p) => p.title).join(", ") })}</p> : null}
        </div>
        <h2 className="text-[22px] font-bold">{t("Next passage for each child")}</h2>
        <ul className="grid gap-1">
          {db.students.filter((s) => s.lang === lang).map((s) => {
            const next = suggestNext(s, db);
            return (
              <li key={s.id} className="row flex flex-wrap items-center gap-3 py-2">
                <span className="w-40 text-[19px] font-semibold" lang={s.lang}>{s.name}</span>
                <span className="flex-1 text-[17px]" lang={s.lang}>
                  {next ? `${t(LEVEL_NAME[next.level])} · ${next.title}${next.grade ? ` (${t("Grade {g}", { g: next.grade })})` : ""}` : t("No passage")}
                  {s.problemSounds.length ? <span className="text-ink/60"> · {t("sounds: {x}", { x: s.problemSounds.join(" ") })}</span> : null}
                </span>
                {next ? (
                  <button type="button" className="tap rounded-[10px] bg-indigo px-4 text-[17px] font-semibold text-chalk" onClick={() => go(`#/test?student=${s.id}&passage=${next.id}`)}>
                    {t("Start check")}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
