import { useState } from "react";
import { go } from "../router";
import { generatePractice } from "../score/generate";
import { cleanStory } from "../score/notes";
import { listenOnce } from "../speech/stt";
import { DikshaLinks } from "./Curriculum";
import { useT } from "../i18n";
import { STORIES } from "../stories";
import { useStore } from "../store";
import type { Lang, Level, Passage, Question } from "../types";
import { LEVELS, LEVEL_NAME } from "../types";
import { BigButton, IconMic, Top } from "../ui";

const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: "kn", label: "ಕನ್ನಡ", speech: "kn-IN" },
  { id: "hi", label: "हिन्दी", speech: "hi-IN" },
  { id: "en", label: "English", speech: "en-IN" },
];

const chip = (on: boolean) => `tap rounded-[10px] border-[1.5px] px-3 text-[16px] font-semibold ${on ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`;
const input = "w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink";
const SpeechCtor = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

function blank(): Passage {
  return { id: `custom-${Date.now()}`, lang: "kn", level: "story", title: "", text: "", custom: true, questions: [] };
}

export function Content() {
  const { t } = useT();
  const { db, update } = useStore();
  const [lang, setLang] = useState<Lang | "all">("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [edit, setEdit] = useState<Passage | null>(null);
  const [listening, setListening] = useState(false);
  const [sound, setSound] = useState("");
  const [genLang, setGenLang] = useState<Lang>("kn");
  const [genLevel, setGenLevel] = useState<Level>("words");
  const [msg, setMsg] = useState("");
  const [teller, setTeller] = useState("");
  const [story, setStory] = useState("");
  const [tellBusy, setTellBusy] = useState(false);

  const list = db.passages.filter((p) => (lang === "all" || p.lang === lang) && (level === "all" || p.level === level));

  function save(p: Passage) {
    if (!p.text.trim()) return;
    const clean = { ...p, title: p.title.trim() || p.text.trim().slice(0, 24), questions: (p.questions ?? []).filter((q) => q.prompt.trim()) };
    update((cur) => ({
      ...cur,
      passages: cur.passages.some((x) => x.id === p.id) ? cur.passages.map((x) => (x.id === p.id ? clean : x)) : [...cur.passages, clean],
    }));
    setEdit(null);
  }

  function dictate() {
    if (!edit) return;
    const rec = new SpeechCtor();
    rec.lang = LANGS.find((l) => l.id === edit.lang)!.speech;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      const said = [...e.results].map((r: any) => r[0].transcript).join(" ");
      setEdit((cur) => (cur ? { ...cur, text: `${cur.text} ${said}`.trim() } : cur));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  }

  function setQ(i: number, patch: Partial<Question>) {
    setEdit((cur) => cur && { ...cur, questions: (cur.questions ?? []).map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  }

  function make() {
    const made = generatePractice(sound.trim(), genLang, db, genLevel);
    if (!made) return setMsg(t("No words with that sound in the passages yet."));
    update((cur) => ({ ...cur, passages: [...cur.passages.filter((p) => p.id !== made.id), made] }));
    setMsg(`Saved "${made.title}".`);
  }

  if (edit) {
    const seed = !edit.custom;
    return (
      <main>
        <Top title={t(db.passages.some((p) => p.id === edit.id) ? "Edit passage" : "New passage")} onBack={() => setEdit(null)} />
        <div className="grid gap-3 pl-14 pr-4 py-4">
          {seed ? <p className="text-[16px] text-ink/70">{t("Built-in passage: only the tags can change.")}</p> : null}
          <input className={input} placeholder={t("Title")} value={edit.title} disabled={seed} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          <textarea className={input} rows={5} lang={edit.lang} placeholder={t("Passage text")} value={edit.text} disabled={seed} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
          {SpeechCtor && !seed ? (
            <button type="button" className={`tap flex items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-indigo text-[18px] font-semibold ${listening ? "bg-indigo text-chalk" : "text-indigo"}`} onClick={dictate} disabled={listening}>
              <span className="h-6 w-6 [&>svg]:h-6 [&>svg]:w-6"><IconMic /></span>
              {listening ? t("Listening...") : t("Dictate")}
            </button>
          ) : null}
          <div className="grid grid-cols-3 gap-2">
            {LANGS.map((l) => (
              <button key={l.id} type="button" disabled={seed} className={chip(edit.lang === l.id)} onClick={() => setEdit({ ...edit, lang: l.id })}>{l.label}</button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((l) => (
              <button key={l} type="button" disabled={seed} className={chip(edit.level === l)} onClick={() => setEdit({ ...edit, level: l })}>{t(LEVEL_NAME[l])}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select className={input} value={edit.grade ?? ""} onChange={(e) => setEdit({ ...edit, grade: e.target.value ? +e.target.value : undefined })}>
              <option value="">{t("Grade")}</option>
              {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>{t("Grade {g}", { g })}</option>)}
            </select>
            <input className={input} placeholder={t("Chapter")} value={edit.chapter ?? ""} onChange={(e) => setEdit({ ...edit, chapter: e.target.value })} />
          </div>
          <input className={input} lang={edit.lang} placeholder={t("Target sounds, separated by commas")} value={(edit.sounds ?? []).join(", ")} onChange={(e) => setEdit({ ...edit, sounds: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) })} />
          {!seed || (edit.questions?.length ?? 0) > 0 ? <h2 className="text-[18px] font-bold">{t("Questions")}</h2> : null}
          {(edit.questions ?? []).map((q, i) => (
            <div key={i} className="grid gap-1 border-b border-rule pb-2">
              <input className={input} lang={edit.lang} placeholder={t("Question")} value={q.prompt} disabled={seed} onChange={(e) => setQ(i, { prompt: e.target.value })} />
              <input className={input} lang={edit.lang} placeholder={t("Keywords, separated by commas")} value={q.keywords.join(", ")} disabled={seed} onChange={(e) => setQ(i, { keywords: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) })} />
              {seed ? null : <button type="button" className="text-left text-[16px] text-redpen" onClick={() => setEdit({ ...edit, questions: edit.questions!.filter((_, j) => j !== i) })}>{t("Remove")}</button>}
            </div>
          ))}
          {seed ? null : <button type="button" className={chip(false)} onClick={() => setEdit({ ...edit, questions: [...(edit.questions ?? []), { prompt: "", keywords: [] }] })}>{t("+ Question")}</button>}
          <BigButton onClick={() => save(edit)}>{t("Save")}</BigButton>
        </div>
      </main>
    );
  }

  return (
    <main>
      <Top title={t("Passages")} onBack={() => go("#/class")} />
      <div className="grid gap-3 pl-14 pr-4 py-4">
        <div className="flex flex-wrap gap-2">
          {(["all", ...LANGS.map((l) => l.id)] as const).map((l) => (
            <button key={l} type="button" className={chip(lang === l)} onClick={() => setLang(l)}>{l === "all" ? t("All") : LANGS.find((x) => x.id === l)!.label}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", ...LEVELS] as const).map((l) => (
            <button key={l} type="button" className={chip(level === l)} onClick={() => setLevel(l)}>{l === "all" ? t("All levels") : t(LEVEL_NAME[l])}</button>
          ))}
        </div>
        <BigButton onClick={() => setEdit(blank())}>{t("+ Add passage")}</BigButton>
        <ul className="grid gap-2">
          {list.map((p) => (
            <li key={p.id} className="row grid gap-1 py-2">
              <div className="text-[19px] font-semibold" lang={p.lang}>{p.title}{p.practice ? " (practice)" : ""}</div>
              <div className="text-[16px] text-ink/70">
                {LANGS.find((l) => l.id === p.lang)!.label} · {LEVEL_NAME[p.level]}
                {p.grade ? ` · Grade ${p.grade}` : ""}
                {p.chapter ? ` · ${p.chapter}` : ""} · {p.questions?.length ?? 0} questions
              </div>
              {p.sounds?.length ? <div className="text-[16px]" lang={p.lang}>{t("Sounds: {x}", { x: p.sounds.join(" ") })}</div> : null}
              <DikshaLinks p={p} />
              <div className="flex gap-4 text-[17px] font-semibold">
                <button type="button" className="tap text-indigo" onClick={() => setEdit(p)}>{t("Edit")}</button>
                {p.custom ? (
                  <button type="button" className="tap text-redpen" onClick={() => confirm(`Delete "${p.title}"?`) && update((cur) => ({ ...cur, passages: cur.passages.filter((x) => x.id !== p.id) }))}>{t("Delete")}</button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <h2 className="mt-2 text-[20px] font-bold">{t("Story library")}</h2>
        <ul className="grid gap-2" data-testid="story-library">
          {STORIES.filter((x) => (lang === "all" || x.lang === lang) && (level === "all" || x.level === level)).map((x) => (
            <li key={x.id} className="row grid gap-1 py-2" lang={x.lang}>
              <div className="text-[19px] font-semibold"><span aria-hidden="true">{x.pic}</span> {x.title}</div>
              <div className="text-[16px] text-ink/70">{LANGS.find((l) => l.id === x.lang)!.label} · {t(LEVEL_NAME[x.level])}</div>
              <p className="text-[18px]">{x.text}</p>
              <details className="text-[17px]">
                <summary className="tap cursor-pointer font-semibold text-indigo">{t("Question")}</summary>
                <p>{x.questions[0].prompt}</p>
                <p className="font-bold text-leaf">{t("Answer")}: {x.answer}</p>
              </details>
            </li>
          ))}
        </ul>
        <h2 className="mt-2 text-[20px] font-bold">{t("Make practice passage for a sound")}</h2>
        <input className={input} placeholder={t("Sound or akshara, e.g. ಶ")} lang={genLang} value={sound} onChange={(e) => setSound(e.target.value)} />
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((l) => <button key={l.id} type="button" className={chip(genLang === l.id)} onClick={() => setGenLang(l.id)}>{l.label}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(["words", "sentences"] as const).map((l) => <button key={l} type="button" className={chip(genLevel === l)} onClick={() => setGenLevel(l)}>{t(LEVEL_NAME[l])}</button>)}
        </div>
        <BigButton tone="paper" onClick={make}>{t("Make and save")}</BigButton>
        {msg ? <p className="text-[17px] text-leaf">{msg}</p> : null}
        <h2 className="mt-2 text-[20px] font-bold">{t("Own-voice story")}</h2>
        <input className={input} placeholder={t("Storyteller's name, e.g. Meena")} value={teller} onChange={(e) => setTeller(e.target.value)} />
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((l) => <button key={l.id} type="button" className={chip(genLang === l.id)} onClick={() => setGenLang(l.id)}>{l.label}</button>)}
        </div>
        <BigButton tone="paper" onClick={() => { setTellBusy(true); void listenOnce(genLang, 30000).then((x) => (setTellBusy(false), setStory(cleanStory(`${story} ${x}`)))); }}>
          {tellBusy ? t("Listening...") : t("Tell a story")}
        </BigButton>
        <textarea className={input} rows={4} lang={genLang} placeholder={t("Story text")} value={story} onChange={(e) => setStory(e.target.value)} />
        <BigButton
          onClick={() => {
            const text = cleanStory(story);
            if (!text) return;
            save({ id: `custom-${Date.now()}`, lang: genLang, level: "paragraph", title: t("Class reads {x}'s story", { x: teller.trim() || "our" }), text, custom: true, questions: [] });
            setStory("");
            setMsg(t("Story saved."));
          }}
        >
          {t("Save story")}
        </BigButton>
      </div>
    </main>
  );
}
