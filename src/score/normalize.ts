import type { VariantPair } from "../types";

const BUILTIN: [string, string][] = [
  ["ಳ", "ಲ"],
  ["ಶ", "ಸ"],
  ["ళ", "ల"],
  ["ळ", "ल"],
  ["श", "स"],
];

// ZWJ/ZWNJ, visarga (Devanagari/Kannada/Telugu), nukta (NFKC already splits क़ ज़ फ़ into base+nukta): ASR noise, not a different word.
const NOISE = /[\u200c\u200d\u0903\u0c83\u0c03\u093c]/g;
// Kannada/Telugu/Tamil final -u / halant and Hindi final halant: ASR drops or adds them. Keep >=2 chars before so letters like ಕು stay distinct.
const FINAL = /(?<=\S{2})[\u0cc1\u094d\u0ccd\u0c41\u0c4d\u0bc1]$/u;
// ponytail: English number words 0-20 only; compounds ("twenty one") stay words.
const NUMBERS = Object.fromEntries(
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"
    .split(" ")
    .map((word, n) => [word, String(n)]),
);

let FOLDED_BUILTIN: [string, string][] | undefined;
const EXTRA_CACHE = new WeakMap<VariantPair[], [string, string][]>();

function pairsOf(extra: VariantPair[]): [string, string][] {
  FOLDED_BUILTIN ??= BUILTIN.map(([a, b]) => [a.normalize("NFKC").toLowerCase(), b.normalize("NFKC").toLowerCase()]);
  if (!extra.length) return FOLDED_BUILTIN;
  let cached = EXTRA_CACHE.get(extra);
  if (!cached) {
    cached = [
      ...FOLDED_BUILTIN,
      ...extra
        .filter((pair) => pair.from && pair.to)
        .map((pair) => [pair.from.normalize("NFKC").toLowerCase(), pair.to.normalize("NFKC").toLowerCase()] as [string, string]),
    ];
    EXTRA_CACHE.set(extra, cached);
  }
  return cached;
}

const LOANS: string[][] = [
  ["school", "स्कूल", "ಸ್ಕೂಲ್"],
  ["bus", "बस", "ಬಸ್", "ಬಸ್ಸು"],
  ["teacher", "टीचर", "ಟೀಚರ್"],
  ["book", "बुक", "ಬುಕ್"],
  ["story", "स्टोरी", "ಸ್ಟೋರಿ"],
];

export function fold(input: string, extra: VariantPair[] = []): string {
  let text = input.normalize("NFKC").toLowerCase().replace(NOISE, "").replace(/\u0901/g, "\u0902");
  text = NUMBERS[text] ?? text;
  for (const [source, target] of pairsOf(extra)) {
    if (!source || source === target) continue;
    text = text.split(source).join(target);
  }
  return text.replace(FINAL, "");
}

export function codePoints(input: string): string[] {
  return [...input];
}

export function levenshtein(a: string, b: string): number {
  const left = codePoints(a);
  const right = codePoints(b);
  const rows = left.length + 1;
  const cols = right.length + 1;
  const dp: number[] = Array(cols).fill(0);
  for (let j = 0; j < cols; j++) dp[j] = j;
  for (let i = 1; i < rows; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j < cols; j++) {
      const current = dp[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = current;
    }
  }
  return dp[cols - 1];
}

let FOLDED_LOANS: string[][] | undefined;
function sameLoan(a: string, b: string): boolean {
  FOLDED_LOANS ??= LOANS.map((group) => group.map((item) => fold(item)));
  return FOLDED_LOANS.some((group) => group.includes(a) && group.includes(b));
}

/** Score whether the word was read. Short items must match exactly so letters do not collapse. */
export function wordsMatch(heard: string, expected: string, extra: VariantPair[] = []): boolean {
  return foldedMatch(fold(heard, extra), fold(expected, extra));
}

/** wordsMatch for strings already passed through fold. */
export function foldedMatch(left: string, right: string): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  if (sameLoan(left, right)) return true;
  const shorter = Math.min(codePoints(left).length, codePoints(right).length);
  if (shorter < 4) return false;
  return levenshtein(left, right) <= 1;
}
