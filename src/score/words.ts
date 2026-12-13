import { isFunctionWord } from "./diagnose";
import type { DB, Lang, SrsCard, Student } from "../types";

export interface BankWord {
  word: string;
  meaning: string;
  lang: Lang;
  source: "glossary" | "misread";
}

/** Glossary of passages this child read, plus content words they missed. */
export function wordBank(student: Student, db: DB): BankWord[] {
  const seen = new Set<string>();
  const out: BankWord[] = [];
  const add = (word: string, meaning: string, source: BankWord["source"]) => {
    const key = word.toLowerCase();
    if (!word || seen.has(key) || isFunctionWord(word)) return;
    seen.add(key);
    out.push({ word, meaning, lang: student.lang, source });
  };
  const read = new Set(db.attempts.filter((a) => a.studentId === student.id).map((a) => a.passageId));
  for (const passage of db.passages) {
    if (passage.lang !== student.lang || !read.has(passage.id)) continue;
    for (const entry of passage.glossary ?? []) add(entry.word, entry.meaning, "glossary");
  }
  for (const attempt of db.attempts) {
    if (attempt.studentId !== student.id) continue;
    for (const token of attempt.alignment ?? []) {
      if (token.status === "substituted" || token.status === "skipped") add(token.word, "", "misread");
    }
  }
  return out;
}

export function freshCards(student: Student, db: DB, today: string): SrsCard[] {
  const have = new Set((db.cards ?? []).filter((card) => card.studentId === student.id).map((card) => card.word.toLowerCase()));
  return wordBank(student, db)
    .filter((word) => !have.has(word.word.toLowerCase()))
    .map((word) => ({
      id: `${student.id}:${word.word}`,
      studentId: student.id,
      word: word.word,
      lang: student.lang,
      meaning: word.meaning,
      box: 1,
      due: today.slice(0, 10),
      added: today,
    }));
}

export function newWordsThisWeek(cards: SrsCard[], studentId: string, now = Date.now()): number {
  const start = now - 7 * 864e5;
  return cards.filter((card) => card.studentId === studentId && +new Date(card.added) >= start).length;
}
