import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { alignReading, tokenizePassage } from "../src/score/align";
import { benchmark } from "../src/score/benchmark";
import type { Attempt, Lang, TokenStatus, Word } from "../src/types";

interface Sample { passage: string; sttWords: Word[]; teacherLabels: TokenStatus[] }
const root = join(__dirname, "data");
const pct = (x: number | null | undefined) => (x == null ? "n/a" : `${(x * 100).toFixed(1)}%`);

function load() {
  const items: { attempt: Attempt; lang: Lang; id: string }[] = [];
  for (const lang of readdirSync(root) as Lang[]) {
    for (const f of readdirSync(join(root, lang)).filter((x) => x.endsWith(".json"))) {
      const s = JSON.parse(readFileSync(join(root, lang, f), "utf8")) as Sample;
      const alignment = alignReading(tokenizePassage(s.passage), s.sttWords).map((t, i) => ({ ...t, teacherStatus: s.teacherLabels[i] }));
      if (alignment.length !== s.teacherLabels.length) throw new Error(`${lang}/${f}: ${s.teacherLabels.length} labels for ${alignment.length} passage tokens`);
      const spanSec = Math.max(...s.sttWords.map((w) => w.end), 0) - Math.min(...s.sttWords.map((w) => w.start), 0);
      items.push({ lang, id: `${lang}/${f}`, attempt: { alignment, spanSec, reviewed: true } as unknown as Attempt });
    }
  }
  return items;
}

describe("accuracy eval", () => {
  it("prints per-language agreement, error precision/recall, WCPM gap", () => {
    const items = load();
    expect(items.length).toBeGreaterThan(0);
    const rows = (Object.keys(benchmark(items).byLang) as Lang[]).map((lang) => {
      const r = benchmark(items.filter((i) => i.lang === lang));
      return { lang, files: r.attempts, words: r.words, agreement: pct(r.agreement), precision: pct(r.precision), recall: pct(r.recall), "wcpm |gap|": r.wcpmMeanAbsDiff?.toFixed(1) ?? "n/a" };
    });
    console.table(rows);
    for (const r of rows) expect(r.words).toBeGreaterThan(0);
  });
});
