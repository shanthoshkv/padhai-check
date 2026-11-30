import { useState } from "react";
import { go, queryOf } from "../router";
import { tagSounds } from "../score/notes";
import { addPassage, addVariant } from "../storage";
import { useStore } from "../store";
import type { Lang, Level } from "../types";
import { LEVELS, LEVEL_NAME } from "../types";
import { BigButton, Top, WisprField } from "../ui";

const LANGS: { id: Lang; label: string }[] = [
  { id: "kn", label: "ಕನ್ನಡ" },
  { id: "hi", label: "हिन्दी" },
  { id: "en", label: "English" },
];

export function PassageScreen() {
  const { db, update } = useStore();
  const [text, setText] = useState("");
  const [question, setQuestion] = useState("");
  const [keywords, setKeywords] = useState("");
  const [lang, setLang] = useState<Lang>("kn");
  const [level, setLevel] = useState<Level>("story");
  const [saved, setSaved] = useState(false);
  const custom = db.passages.filter((item) => item.custom);

  return (
    <main>
      <Top title="New passage" onBack={() => go("#/class")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <WisprField value={text} onChange={setText} example="Dictate the passage, with commas and full stops." testId="passage-field" />
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((item) => (
            <button key={item.id} type="button" className={`tap rounded-[10px] border-[1.5px] text-[18px] font-semibold ${lang === item.id ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`} onClick={() => setLang(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {LEVELS.map((item) => (
            <button key={item} type="button" className={`tap rounded-[10px] border-[1.5px] text-[16px] font-semibold ${level === item ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`} onClick={() => setLevel(item)}>
              {LEVEL_NAME[item]}
            </button>
          ))}
        </div>
        <WisprField value={question} onChange={setQuestion} example="Optional question" testId="question-field" />
        <WisprField value={keywords} onChange={setKeywords} example="Keywords, separated by commas" testId="keyword-field" />
        <BigButton
          onClick={() => {
            if (!text.trim()) return;
            const keys = keywords
              .split(/[,،]/)
              .map((item) => item.trim())
              .filter(Boolean);
            update((current) =>
              addPassage(current, {
                id: `custom-${Date.now()}`,
                lang,
                level,
                title: text.trim().slice(0, 24),
                text: text.trim(),
                custom: true,
                questions: question.trim() ? [{ prompt: question.trim(), keywords: keys.length ? keys : [question.trim()] }] : undefined,
              }),
            );
            setSaved(true);
            setText("");
          }}
        >
          Save passage
        </BigButton>
        {saved ? <p className="text-[18px] text-leaf">Saved. It shows up when you start that level.</p> : null}
        <ul className="grid gap-2">
          {custom.map((item) => (
            <li key={item.id} className="text-[18px]" lang={item.lang}>
              {LEVEL_NAME[item.level]} · {item.title}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function VariantsScreen() {
  const { db, update } = useStore();
  const [text, setText] = useState(() => queryOf(location.hash).get("pair") ?? "");
  return (
    <main>
      <Top title="Sound pairs" onBack={() => go("#/class")} />
      <div className="grid gap-4 pl-14 pr-4 py-4">
        <p className="text-[18px] leading-snug">Say a pair the way you hear it. Ba aur da. ಶ ಮತ್ತು ಸ.</p>
        <WisprField value={text} onChange={setText} example="ba aur da" testId="variant-field" />
        <BigButton
          onClick={() => {
            const sounds = tagSounds(text);
            if (!sounds.length) return;
            const [from, to] = sounds[0].split("/");
            update((current) => addVariant(current, { from, to }));
            setText("");
          }}
        >
          Add pair
        </BigButton>
        <ul className="grid gap-2">
          {db.variants.map((pair) => (
            <li key={`${pair.from}/${pair.to}`} className="text-[20px] font-semibold">
              {pair.from} → {pair.to}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
