import { useState } from "react";
import { applyLocale, translate, useT } from "./i18n";
import { loadLocale } from "./locales/load";
import { wordsMatch } from "./score/normalize";
import { listenOnce } from "./speech/stt";
import { neuralClip, speak } from "./speech/tts";
import { BigButton, IconSpeaker } from "./ui";

/** Tap a missed word: hear it slowly, say it back, it turns green. Practice only, the score is untouched. */
export function MissedWords({ words, lang }: { words: string[]; lang: string }) {
  const { t } = useT();
  const [got, setGot] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  if (!words.length) return null;
  async function tryWord(word: string) {
    setBusy(word);
    await speak(word, lang, 0.7);
    const answer = await listenOnce(lang, 4000);
    if (answer && wordsMatch(answer, word)) setGot((all) => [...all, word]);
    setBusy("");
  }
  return (
    <section className="grid gap-2" data-testid="missed-words">
      <h2 className="text-[22px] font-bold">{t("Practise this word together:")}</h2>
      <div className="flex flex-wrap gap-2" lang={lang}>
        {words.map((word) => (
          <button key={word} type="button" disabled={!!busy} onClick={() => void tryWord(word)}
            className={`tap inline-flex items-center gap-2 rounded-[10px] border-[1.5px] px-3 text-[24px] font-semibold ${got.includes(word) ? "border-leaf bg-leaf text-chalk" : "border-redpen text-redpen"}`}>
            {got.includes(word) ? "✓" : <IconSpeaker />} {word}
          </button>
        ))}
      </div>
      {busy ? <p className="text-[18px]" role="status">{t("Listening…")} {busy}</p> : null}
    </section>
  );
}

/** A short spoken note in the parent's language, shared as an audio file (WhatsApp) or downloaded. */
export function ParentVoiceNote({ name, lang, word }: { name: string; lang: string; word?: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    const pack = await loadLocale(lang);
    if (Object.keys(pack).length) applyLocale(lang, pack);
    const text = [
      `${name}.`,
      translate(lang, "Your child read today."),
      translate(lang, "Please listen to them read for ten minutes at home."),
      word ? `${translate(lang, "Practise this word together:")} ${word}.` : "",
    ].join(" ");
    const blob = await neuralClip(text, lang, 0.9);
    setBusy(false);
    if (!blob) return void speak(text, lang);
    const file = new File([blob], `${name}.mp3`, { type: "audio/mpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <BigButton tone="paper" testId="voice-note" onClick={() => { if (!busy) void send(); }}>
      {busy ? "…" : "🔊 "}{t("Share with parent (WhatsApp)")}
    </BigButton>
  );
}
