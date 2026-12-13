import { useState } from "react";
import { useT } from "../i18n";
import { go } from "../router";
import { makeRound, parseSpokenNumber } from "../score/numeracy";
import { listenOnce } from "../speech/stt";
import { speak } from "../speech/tts";
import { BigButton, SpeakerButton, Top } from "../ui";

export function Numeracy() {
  const { t, lang } = useT();
  const [round, setRound] = useState(makeRound);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const done = i >= round.length;
  const item = round[i];

  function answer(text: string) {
    setHeard(text);
    if (parseSpokenNumber(text, lang) === item.answer) setScore((s) => s + 1);
    window.setTimeout(() => {
      setHeard("");
      setTyped("");
      setI((n) => n + 1);
    }, 900);
  }

  return (
    <main data-testid="numeracy">
      <Top title="Numbers check" onBack={() => go("#/")} />
      <section className="grid gap-4 pl-14 pr-4 py-6">
        {done ? (
          <>
            <p className="text-[64px] font-bold leading-none text-indigo" data-testid="numeracy-score">
              {score}/{round.length}
            </p>
            <BigButton
              onClick={() => {
                setRound(makeRound());
                setI(0);
                setScore(0);
              }}
            >
              {t("Try again")}
            </BigButton>
          </>
        ) : (
          <>
            <p className="text-[18px] font-semibold text-indigo">
              {i + 1}/{round.length}
            </p>
            <p className="text-center text-[72px] font-bold leading-none" data-testid="numeracy-prompt">
              {item.prompt}
            </p>
            <SpeakerButton onClick={() => void speak(item.prompt.replace("+", t("plus")), lang)} />
            <p className="min-h-[28px] text-[22px]">{heard}</p>
            <BigButton onClick={() => void listenOnce(lang, 5000).then((text) => answer(text || "…"))}>{t("Say the answer")}</BigButton>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed) answer(typed);
              }}
            >
              <input className="tap w-full rounded-[10px] border-[1.5px] border-indigo px-3 text-[20px]" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} />
              <button type="submit" className="tap rounded-[10px] bg-indigo px-4 text-chalk">
                OK
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
