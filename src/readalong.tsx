import { useEffect, useMemo, useRef } from "react";
import { useT } from "./i18n";
import { tokenizePassage } from "./score/align";
import { wordsMatch } from "./score/normalize";
import type { Lang, PassageToken, VariantPair, Word } from "./types";

export type RaStatus = "unread" | "read" | "skipped";
export interface RaState {
  cursor: number;
  seen: number;
  statuses: RaStatus[];
}

const LOOKAHEAD = 3;

export const raStart = (n: number): RaState => ({ cursor: 0, seen: 0, statuses: Array<RaStatus>(n).fill("unread") });

/** Greedy: each heard word may match one of the next few passage tokens; tokens jumped over turn amber. Unmatched words are ignored. */
export function advance(tokens: PassageToken[], heard: string[], prev: RaState, variants: VariantPair[] = []): RaState {
  const statuses = prev.statuses.slice();
  let cursor = prev.cursor;
  for (const h of heard.slice(prev.seen)) {
    for (let j = cursor; j < Math.min(tokens.length, cursor + 1 + LOOKAHEAD); j++) {
      if (!wordsMatch(h, tokens[j].word, variants)) continue;
      for (let k = cursor; k < j; k++) statuses[k] = "skipped";
      statuses[j] = "read";
      cursor = j + 1;
      break;
    }
  }
  return { cursor, seen: heard.length, statuses };
}

/** 1-based sentence the cursor is in, and the sentence count. A sentence ends at . ? ! */
export function sentenceOf(tokens: PassageToken[], cursor: number): { n: number; total: number } {
  const end = (k: number) => tokens[k].punct === "." || tokens[k].punct === "?" || tokens[k].punct === "!";
  let n = 1;
  let total = 0;
  tokens.forEach((_, k) => {
    if (end(k)) {
      total++;
      if (k < cursor) n++;
    }
  });
  if (!tokens.length || !end(tokens.length - 1)) total++;
  return { n: Math.min(n, total), total };
}

const CLS: Record<RaStatus, string> = {
  read: "text-leaf underline decoration-leaf decoration-2 underline-offset-4",
  skipped: "text-marigold underline decoration-marigold decoration-dotted decoration-2 underline-offset-4",
  unread: "",
};

export function ReadAlong({
  text,
  lang,
  words,
  interim = [],
  variants,
  nudgeText,
}: {
  text: string;
  lang: Lang;
  words: Word[];
  interim?: string[];
  variants: VariantPair[];
  nudgeText?: string;
}) {
  const { t } = useT();
  const tokens = useMemo(() => tokenizePassage(text), [text]);
  const base = useRef<RaState>(raStart(tokens.length));
  // committed (final) words only move forward; interim words are applied on top and never stored
  const heard = words.filter((w) => w.confidence >= 0.5 && w.text).map((w) => w.text);
  if (heard.length < base.current.seen || base.current.statuses.length !== tokens.length) base.current = raStart(tokens.length);
  base.current = advance(tokens, heard, base.current, variants);
  const live = advance(tokens, interim.flatMap((s) => s.split(/\s+/).filter(Boolean)), { ...base.current, seen: 0 }, variants);
  const cur = live.cursor;
  const curRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    curRef.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [cur]);
  const sent = sentenceOf(tokens, cur);
  const done = live.statuses.filter((s) => s === "read").length;
  return (
    <div data-testid="reading" lang={lang}>
      {nudgeText ? (
        <p data-testid="nudge" className="mb-3 rounded-[4px] border-l-4 border-marigold bg-white px-3 py-2 text-[19px] font-semibold leading-snug">
          {nudgeText}
        </p>
      ) : null}
      <p role="status" aria-live="polite" className="sr-only" data-testid="ra-sentence">
        {t("Sentence {n} of {total}", { n: sent.n, total: sent.total })}
      </p>
      <p className="mb-2 text-[16px] font-semibold text-indigo">
        {t("Reading… {n} of {total} words", { n: done, total: tokens.length })}
      </p>
      <p aria-live="off" className="page text-left text-[32px] leading-[1.9]">
        {tokens.map((tok, i) => (
          <span key={i}>
            <span
              ref={i === cur ? curRef : undefined}
              data-ra={i === cur ? "current" : live.statuses[i]}
              className={`rounded-[4px] px-1 motion-safe:transition-colors motion-safe:duration-200 ${
                i === cur ? "bg-indigo text-white" : CLS[live.statuses[i]]
              }`}
            >
              {tok.word}
              {tok.punct}
            </span>{" "}
          </span>
        ))}
      </p>
    </div>
  );
}
