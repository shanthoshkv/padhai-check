import { useState } from "react";
import { useT } from "./i18n";
import { speak, stopSpeaking } from "./speech/tts";
import { IconSpeaker } from "./ui";

const btn = "tap rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo";

/** On every screen: read the selected text, the whole page, or anything typed here. */
export function ReadAloud({ raised }: { raised: boolean }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const say = (value: string) => void speak(value, lang);
  return (
    <div className={`no-print fixed right-3 z-50 grid justify-items-end gap-2 ${raised ? "bottom-24" : "bottom-3"}`}>
      {open ? (
        <div className="grid w-72 max-w-[calc(100vw-1.5rem)] gap-2 rounded-[10px] border-[1.5px] border-indigo bg-paper p-3">
          <textarea className="min-h-28 rounded-[10px] border border-rule p-2 text-[18px]" value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Read aloud")} placeholder="Aa अ ಅ…" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => say(text)}>{t("Speak")}</button>
            <button type="button" className={btn} onClick={() => say(document.querySelector<HTMLElement>(".notebook")?.innerText ?? "")}>📄 {t("Read aloud")}</button>
            <button type="button" className={btn} onClick={stopSpeaking}>{t("Stop")}</button>
          </div>
        </div>
      ) : null}
      {/* preventDefault keeps the page's text selection alive while the button is pressed */}
      <button type="button" className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-indigo bg-paper/90 text-indigo" aria-label={t("Read aloud")} aria-expanded={open} onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          const picked = window.getSelection()?.toString().trim();
          if (picked) say(picked);
          else setOpen(!open);
        }}>
        <IconSpeaker />
      </button>
    </div>
  );
}
