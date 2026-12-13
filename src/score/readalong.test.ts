import { describe, expect, it } from "vitest";
import { advance, raStart, sentenceOf } from "../readalong";
import { tokenizePassage } from "./align";

const toks = tokenizePassage("the cat sat on the mat today");

describe("read-along advance", () => {
  it("marks matched words and moves the cursor", () => {
    const s = advance(toks, ["the", "cat"], raStart(toks.length));
    expect(s.cursor).toBe(2);
    expect(s.statuses.slice(0, 3)).toEqual(["read", "read", "unread"]);
  });
  it("marks jumped-over words skipped", () => {
    const s = advance(toks, ["the", "sat"], raStart(toks.length));
    expect(s.statuses.slice(0, 3)).toEqual(["read", "skipped", "read"]);
    expect(s.cursor).toBe(3);
  });
  it("ignores unmatched words and is incremental", () => {
    const a = advance(toks, ["the", "zzz"], raStart(toks.length));
    expect(a.cursor).toBe(1);
    const b = advance(toks, ["the", "zzz", "cat"], a);
    expect(b.cursor).toBe(2);
    expect(b.seen).toBe(3);
  });
  it("sentenceOf counts sentences by cursor", () => {
    const t2 = tokenizePassage("a b. c d? e f");
    expect(sentenceOf(t2, 0)).toEqual({ n: 1, total: 3 });
    expect(sentenceOf(t2, 2)).toEqual({ n: 2, total: 3 });
    expect(sentenceOf(t2, 5)).toEqual({ n: 3, total: 3 });
    expect(sentenceOf(tokenizePassage("a b."), 2)).toEqual({ n: 1, total: 1 });
  });
});
