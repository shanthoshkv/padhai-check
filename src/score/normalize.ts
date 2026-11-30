import type { VariantPair } from "../types";

const BUILTIN: [string, string][] = [
  ["ಳ", "ಲ"],
  ["ಶ", "ಸ"],
  ["श", "स"],
  ["ज़", "ज"],
  ["ज़", "ज"],
  ["\u091c\u093c", "\u091c"],
];

const LOANS: string[][] = [
  ["school", "स्कूल", "ಸ್ಕೂಲ್"],
  ["bus", "बस", "ಬಸ್", "ಬಸ್ಸು"],
  ["teacher", "टीचर", "ಟೀಚರ್"],
  ["book", "बुक", "ಬುಕ್"],
  ["story", "स्टोरी", "ಸ್ಟೋರಿ"],
];

export function fold(input: string, extra: VariantPair[] = []): string {
  let text = input.normalize("NFKC").toLowerCase();
  const pairs: [string, string][] = [
    ...BUILTIN,
    ...extra
      .filter((pair) => pair.from && pair.to)
      .map((pair) => [pair.from, pair.to] as [string, string]),
  ];
  for (const [from, to] of pairs) {
    const source = from.normalize("NFKC").toLowerCase();
    const target = to.normalize("NFKC").toLowerCase();
    if (!source || source === target) continue;
    text = text.split(source).join(target);
  }
  return text;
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
