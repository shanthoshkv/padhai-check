import { useEffect, useMemo, useState } from "react";
import { tierWords } from "../content/vocab";
import { useT } from "../i18n";
import { fold, wordsMatch } from "../score/normalize";
import { due, review } from "../score/srs";
import { freshCards } from "../score/words";
import { listenOnce } from "../speech/stt";
import { useStore } from "../store";
import type { SrsCard } from "../types";
import { BigButton } from "../ui";

const MODES = ["say", "meaning", "use", "context"] as const;
type Mode = (typeof MODES)[number];
const LABEL: Record<Mode, string> = { say: "Say it", meaning: "Meaning", use: "Use it", context: "Context clue" };

function optionsFor(card: SrsCard, cards: SrsCard[], grade: number): { options: string[]; answer: number } {
  const pool = tierWords(card.lang, grade);
  const right = card.meaning || pool.find((word) => word.word === card.word)?.meaning || card.word;
  const bag = [...pool.map((word) => word.meaning), ...cards.map((item) => item.meaning)].filter((meaning, index, all) => meaning && meaning !== right && all.indexOf(meaning) === index);
  const opts = [right, bag[0] ?? "—", bag[1] ?? "…"];
  const turn = card.word.length % 3;
  return { options: [0, 1, 2].map((index) => opts[(index + turn) % 3]), answer: (3 - turn) % 3 };
}

export function Vocab({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const { db, update } = useStore();
  const { t } = useT();
  const student = db.students.find((item) => item.id === studentId);
  const [mode, setMode] = useState<Mode>("say");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const started = useMemo(() => Date.now(), []);
  useEffect(() => {
    if (!student) return;
    update((current) => {
      const extra = freshCards(student, current, new Date().toISOString());
      return extra.length ? { ...current, cards: [...(current.cards ?? []), ...extra] } : current;
    });
    // Seed missing cards once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);
  if (!student) return null;
  const today = new Date().toISOString().slice(0, 10);
  const mine = (db.cards ?? []).filter((card) => card.studentId === student.id);
  const queue = due(mine, today).slice(0, 8);
  const card = queue[index];
  const grade = db.meta?.grade ?? 5;
  const timedOut = Date.now() - started > 5 * 60 * 1000;

  function mark(correct: boolean) {
    if (!card) return;
    update((current) => ({
      ...current,
      cards: (current.cards ?? []).map((item) => (item.id === card.id ? review(item, correct, today) : item)),
    }));
    setNote(correct ? t("Closer") : t("Try again"));
    setIndex((value) => value + 1);
  }

  if (!card || timedOut) {
    const mastered = mine.filter((item) => item.box >= 5).length;
    return (
      <section className="grid gap-3" data-testid="vocab-done">
        <p className="text-[22px] font-bold">{t("Words mastered: {n}", { n: mastered })}</p>
        <BigButton onClick={onDone}>{t("Back")}</BigButton>
      </section>
    );
  }

  const choice = optionsFor(card, mine, grade);
  return (
    <section className="grid gap-3" data-testid="vocab">
      <div className="grid grid-cols-2 gap-2">
        {MODES.map((item) => (
          <button key={item} type="button" className={`tap rounded-[10px] border-[1.5px] px-2 text-[16px] font-semibold ${mode === item ? "border-indigo bg-indigo text-chalk" : "border-indigo/40"}`} onClick={() => setMode(item)}>
            {t(LABEL[item])}
          </button>
        ))}
      </div>
      <p className="text-[32px] font-bold" lang={student.lang}>{card.word}</p>
      {mode === "context" ? <p className="text-[20px]" lang={student.lang}>{card.word}</p> : null}
      {mode === "meaning" || mode === "context" ? (
        <div className="grid gap-2">
          {choice.options.map((option, optionIndex) => (
            <BigButton key={option} tone="paper" onClick={() => mark(optionIndex === choice.answer)}>{option}</BigButton>
          ))}
        </div>
      ) : (
        <BigButton
          onClick={() => {
            if (db.demoMode) return mark(true);
            void listenOnce(student.lang, 8000).then((heard) => {
              const ok = mode === "say" ? wordsMatch(fold(heard), fold(card.word)) : fold(heard).includes(fold(card.word));
              mark(ok);
            });
          }}
        >
          {t("Say it")}
        </BigButton>
      )}
      {note ? <p className="text-[20px]">{note}</p> : null}
    </section>
  );
}
