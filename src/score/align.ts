import type { AlignedToken, PassageToken, VariantPair, Word } from "../types";
import { fold, foldedMatch, wordsMatch } from "./normalize";

/** Teacher-learned "heard>expected" pairs (folded), see calibration.ts. */
export type Accepted = ReadonlySet<string>;
export const pairKey = (heard: string, want: string) => `${fold(heard)}>${fold(want)}`;

export function tokenizePassage(text: string): PassageToken[] {
  const tokens: PassageToken[] = [];
  const re = /[\p{L}\p{M}\p{N}\u200c\u200d]+|[.,?!।]/gu;
  let pending: PassageToken | null = null;
  for (const match of text.matchAll(re)) {
    const piece = match[0];
    if (piece === "," || piece === "." || piece === "?" || piece === "!" || piece === "।") {
      const punct = piece === "।" ? "." : piece;
      if (!pending) continue;
      const stronger = punct === "?" || punct === "!" || pending.punct === "" || pending.punct === ",";
      if (stronger) pending.punct = punct;
      continue;
    }
    if (pending) tokens.push(pending);
    pending = { word: piece, punct: "" };
  }
  if (pending) tokens.push(pending);
  return tokens;
}

type Take = { kind: "take"; pi: number; ti: number; matched: boolean };
type Skip = { kind: "skip"; pi: number };
type Extra = { kind: "extra"; ti: number };
type Event = Take | Skip | Extra;

export function alignReading(
  passage: PassageToken[],
  words: Word[],
  variants: VariantPair[] = [],
  accepted?: Accepted,
): AlignedToken[] {
  const n = passage.length;
  const m = words.length;
  const want = passage.map((token) => fold(token.word, variants));
  const heard = words.map((word) => fold(word.text, variants));
  const same = (h: string, w: string) => foldedMatch(h, w) || (accepted?.has(`${h}>${w}`) ?? false);
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const back: ("M" | "D" | "I")[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill("M"));

  for (let i = 1; i <= n; i++) {
    dp[i][0] = i;
    back[i][0] = "D";
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = j;
    back[0][j] = "I";
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const matched = same(heard[j - 1], want[i - 1]);
      const diag = dp[i - 1][j - 1] + (matched ? 0 : 1);
      const del = dp[i - 1][j] + 1;
      const ins = dp[i][j - 1] + 1;
      let best = diag;
      let how: "M" | "D" | "I" = "M";
      if (del < best) {
        best = del;
        how = "D";
      }
      if (ins < best) {
        best = ins;
        how = "I";
      }
      dp[i][j] = best;
      back[i][j] = how;
    }
  }

  const events: Event[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const how = i === 0 ? "I" : j === 0 ? "D" : back[i][j];
    if (how === "M") {
      events.push({
        kind: "take",
        pi: i - 1,
        ti: j - 1,
        matched: same(heard[j - 1], want[i - 1]),
      });
      i -= 1;
      j -= 1;
    } else if (how === "D") {
      events.push({ kind: "skip", pi: i - 1 });
      i -= 1;
    } else {
      events.push({ kind: "extra", ti: j - 1 });
      j -= 1;
    }
  }
  events.reverse();

  const aligned: AlignedToken[] = passage.map((token) => ({
    word: token.word,
    punct: token.punct,
    status: "skipped",
    pauseHit: null,
    hesitationBefore: false,
  }));

  let previousTake: Take | null = null;
  for (let index = 0; index < events.length; index++) {
    const event = events[index];
    if (event.kind === "skip") continue;
    if (event.kind === "extra") {
      const next = events[index + 1];
      if (next && next.kind === "take" && next.matched) {
        const said = words[event.ti].text;
        const matchesNext = wordsMatch(said, passage[next.pi].word, variants);
        const matchesPrev =
          previousTake !== null && wordsMatch(said, passage[previousTake.pi].word, variants);
        if (!matchesNext && !matchesPrev) aligned[next.pi].falseStart = said;
      }
      continue;
    }
    const token = aligned[event.pi];
    const heard = words[event.ti];
    token.status = event.matched ? "correct" : "substituted";
    token.heard = heard.text;
    token.start = heard.start;
    token.end = heard.end;
    token.pitchRise = heard.pitchRise;
    previousTake = event;
  }

  for (const token of aligned) {
    if (token.falseStart && token.status === "correct") token.status = "selfCorrected";
  }

  let lastReached = -1;
  aligned.forEach((token, index) => {
    if (token.status === "correct" || token.status === "substituted" || token.status === "selfCorrected") {
      lastReached = index;
    }
  });
  for (let index = lastReached + 1; index < aligned.length; index++) {
    aligned[index] = {
      ...aligned[index],
      status: "unread",
      heard: undefined,
      start: undefined,
      end: undefined,
      falseStart: undefined,
    };
  }
  return aligned;
}
