import type { DB, Lang, Level, Passage } from "../types";
import { soundParts } from "./curriculum";

/** No-LLM practice passage: real words/sentences from existing passages that contain the sound. */
export function generatePractice(sound: string, lang: Lang, db: DB, level: Level = "words"): Passage | null {
  const parts = soundParts(sound).map((part) => part.toLowerCase());
  const has = (text: string) => parts.some((part) => text.toLowerCase().includes(part));
  const source = db.passages.filter((p) => p.lang === lang && !p.practice).map((p) => p.text);
  const words = [...new Set(source.flatMap((t) => t.split(/[\s,.?!।]+/)).filter((w) => w && has(w)))]
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .slice(0, 8);
  const sentences = [...new Set(source.flatMap((t) => t.split(/(?<=[.?!।])\s+/)).filter(has))]
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .slice(0, 3);
  const asSentences = level === "sentences" && sentences.length > 0;
  if (!asSentences && !words.length) return null;
  const text = asSentences ? sentences.join(" ") : words.map((w, i) => w + (i % 2 ? "." : i === words.length - 1 ? "." : ",")).join(" ");
  return {
    id: `practice-${lang}-${asSentences ? "sentences" : "words"}-${sound}`,
    lang,
    level: asSentences ? "sentences" : "words",
    title: `Practice ${sound}`,
    text,
    custom: true,
    practice: true,
    sounds: [sound],
  };
}
