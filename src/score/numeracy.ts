import type { Lang } from "../types";

const list = (s: string, from = 0) => Object.fromEntries(s.split(" ").map((w, i) => [w, i + from]));

// ponytail: coverage ceiling. English 0-100 (compounds via accumulation); Hindi 1-100 in Devanagari (one spelling each) + romanized 1-10;
// Kannada 1-19, tens, 100 (fused 21-99 like ಇಪ್ಪತ್ತೊಂದು unsupported). Add spellings/words from real ASR logs when misses show up.
const EN: Record<string, number> = {
  ...list("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"),
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100,
};
const HI: Record<string, number> = {
  ...list(
    "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस " +
      "इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौंतालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास " +
      "इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर " +
      "इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे " +
      "इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ",
    1,
  ),
  ...list("ek do teen char paanch chhe saat aath nau das", 1),
  sau: 100,
  शून्य: 0,
  पांच: 5,
  छः: 6,
};
const KN: Record<string, number> = {
  ...list("ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು ಹತ್ತು ಹನ್ನೊಂದು ಹನ್ನೆರಡು ಹದಿಮೂರು ಹದಿನಾಲ್ಕು ಹದಿನೈದು ಹದಿನಾರು ಹದಿನೇಳು ಹದಿನೆಂಟು ಹತ್ತೊಂಬತ್ತು", 1),
  ...list("ondu eradu mooru naalku aidu aaru elu entu ombattu hattu", 1),
  ಇಪ್ಪತ್ತು: 20, ಮೂವತ್ತು: 30, ನಲವತ್ತು: 40, ಐವತ್ತು: 50, ಅರವತ್ತು: 60, ಎಪ್ಪತ್ತು: 70, ಎಂಬತ್ತು: 80, ತೊಂಬತ್ತು: 90, ನೂರು: 100, noru: 100,
};
// ponytail: Tamil/Telugu/Marathi 1-10 and 100 only (Marathi also borrows Hindi, same script); extend from ASR logs.
const TA: Record<string, number> = { ...list("ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பத்து", 1), நூறு: 100 };
const TE: Record<string, number> = { ...list("ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది", 1), వంద: 100 };
const MR: Record<string, number> = { ...HI, ...list("एक दोन तीन चार पाच सहा सात आठ नऊ दहा", 1), शंभर: 100 };
const TABLE: Record<Lang, Record<string, number>> = { en: EN, hi: HI, kn: KN, ta: TA, te: TE, mr: MR };

const digits = (s: string) =>
  s.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).replace(/[೦-೯]/g, (c) => String(c.charCodeAt(0) - 0xce6));

/** Spoken or typed answer -> integer, or null when no number was heard. */
export function parseSpokenNumber(text: string, lang: string): number | null {
  const s = digits(text.normalize("NFKC").toLowerCase());
  const d = s.match(/\d+/);
  if (d) return Number(d[0]);
  const words = TABLE[lang as Lang] ?? EN;
  let total = 0;
  let cur = 0;
  let any = false;
  for (const w of s.split(/[^\p{L}\p{M}]+/u)) {
    const n = words[w] ?? EN[w];
    if (n === undefined) continue;
    any = true;
    if (n === 100) {
      total += (cur || 1) * 100;
      cur = 0;
    } else cur += n;
  }
  return any ? total + cur : null;
}

export interface NumItem {
  prompt: string;
  answer: number;
}

/** 10 items: 1-digit, then 2-digit, then 3-digit; odd items are sums. */
export function makeRound(rand: () => number = Math.random): NumItem[] {
  const pick = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  return Array.from({ length: 10 }, (_, i) => {
    const [lo, hi] = i < 4 ? [1, 9] : i < 8 ? [10, 99] : [100, 999];
    if (i % 2 === 0) {
      const n = pick(lo, hi);
      return { prompt: String(n), answer: n };
    }
    const [a, b] = i < 4 ? [pick(1, 9), pick(1, 9)] : i < 8 ? [pick(10, 50), pick(10, 49)] : [pick(100, 500), pick(100, 499)];
    return { prompt: `${a} + ${b}`, answer: a + b };
  });
}
