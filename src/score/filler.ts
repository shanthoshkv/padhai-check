import type { Lang } from "../types";

const SURE: Record<Lang, string[]> = {
  en: ["um", "uh", "umm", "uhh", "basically", "actually", "you know", "i mean"],
  hi: ["matlab", "woh", "haan", "toh", "मतलब", "वो", "हाँ", "हां", "तो"],
  kn: ["ಅದು", "ಅಂದರೆ"],
  ta: ["அது", "அதாவது"],
  te: ["అది", "అంటే"],
  mr: ["म्हणजे", "अं"],
};
// ponytail: "like"/"so" are real words too; without sentence context we only count them past 2 uses.
// Ceiling: a talker who says "like" twice as filler is missed. Upgrade: use pause/word-timing context.
const MAYBE: Record<Lang, string[]> = { en: ["like", "so"], hi: [], kn: [], ta: [], te: [], mr: [] };

export function countFillers(words: string[], lang: Lang): { count: number; list: string[] } {
  const w = words.map((x) => x.toLowerCase().replace(/[.,!?;:"']/g, ""));
  const list: string[] = [];
  const sure = SURE[lang] ?? [];
  for (let i = 0; i < w.length; i++) {
    const two = `${w[i]} ${w[i + 1]}`;
    if (sure.includes(two)) {
      list.push(two);
      i++;
    } else if (sure.includes(w[i])) list.push(w[i]);
  }
  for (const m of MAYBE[lang] ?? []) {
    const n = w.filter((x) => x === m).length;
    if (n > 2) list.push(...Array(n).fill(m));
  }
  return { count: list.length, list };
}
