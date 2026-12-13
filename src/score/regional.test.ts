import { describe, expect, it } from "vitest";
import { instruct, parentSpeech, praise, unclearSpeech } from "../copy";
import { buildPassages } from "../seed";
import type { Lang, Level, Word } from "../types";
import { LEVELS } from "../types";
import { tokenizePassage } from "./align";
import { parseAddStudent, romanize } from "./commands";
import { scoreReading } from "./diagnose";
import { fold } from "./normalize";
import { splitAkshara } from "./syllables";

const NEW: Lang[] = ["ta", "te", "mr"];

function perfect(text: string): Word[] {
  let t = 0.4;
  return tokenizePassage(text).map((tok) => {
    const w = { text: tok.word, start: t, end: t + 0.4, confidence: 0.95 };
    t += tok.punct ? 0.9 : 0.55;
    return w;
  });
}

describe("ta/te/mr tokenising", () => {
  it("keeps combining marks on their base letter, counts words", () => {
    expect(tokenizePassage("அம்மா, அப்பா. வீடு?").map((x) => x.word)).toEqual(["அம்மா", "அப்பா", "வீடு"]);
    expect(tokenizePassage("అమ్మ, నాన్న. పుస్తకం?").map((x) => x.word)).toEqual(["అమ్మ", "నాన్న", "పుస్తకం"]);
    expect(tokenizePassage("आई, बाबा. शाळा?").map((x) => x.word)).toEqual(["आई", "बाबा", "शाळा"]);
    expect(tokenizePassage("क\u200dष ಕ").length).toBe(2);
  });
  it("splits aksharas without orphaning marks", () => {
    expect(splitAkshara("பள்ளி")).toEqual(["ப", "ள்ளி"]);
    expect(splitAkshara("வீடு")).toEqual(["வீ", "டு"]);
    expect(splitAkshara("పుస్తకం")).toEqual(["పు", "స్త", "కం"]);
    expect(splitAkshara("శాళ")).toEqual(["శా", "ళ"]);
    expect(splitAkshara("शाळा")).toEqual(["शा", "ळा"]);
    for (const w of ["பொம்மை", "கொடுத்தாள்", "ఇంటికి", "తెచ్చాడు"]) expect(splitAkshara(w).join("")).toBe(w);
  });
  it("folds ASR noise and the ళ/ळ pairs", () => {
    expect(fold("ళ")).toBe(fold("ల"));
    expect(fold("शाळा")).toBe(fold("शाला"));
    expect(fold("பள்ளி\u200c")).toBe(fold("பள்ளி"));
  });
});

describe("ta/te/mr content", () => {
  const all = buildPassages();
  it("every level has a passage; questions from level sentences up", () => {
    for (const lang of NEW)
      for (const level of LEVELS) {
        const p = all.find((x) => x.lang === lang && x.level === level && !x.practice);
        expect(p, `${lang} ${level}`).toBeTruthy();
        if (level !== "letters" && level !== "words") expect(p!.questions?.length, `${lang} ${level}`).toBeGreaterThan(0);
      }
  });
  it("a perfect reading scores 100% for one passage per level and language", () => {
    for (const lang of NEW)
      for (const level of ["words", "sentences", "paragraph", "story"] as Level[]) {
        const passage = all.find((x) => x.lang === lang && x.level === level && !x.practice)!;
        const s = scoreReading({ passage, words: perfect(passage.text), answers: (passage.questions ?? []).map((q) => q.keywords[0]) });
        expect(s.unclear, `${lang} ${level}`).toBe(false);
        expect(s.accuracy, `${lang} ${level}`).toBe(1);
        if (passage.questions?.length) expect(s.comprehension).toBe(1);
        expect(s.practiceWord).toBeTruthy();
      }
  });
  it("child-facing lines exist in the native script, never the English fallback", () => {
    for (const lang of NEW) {
      expect(instruct(lang, "story")).not.toMatch(/[a-z]{4}/);
      expect(praise(lang, "speed", "x")).not.toMatch(/Super/);
      expect(parentSpeech(lang, "A", 12, 3)).toMatch(/12/);
      expect(parentSpeech(lang, "A", 12, 0)).not.toBe(parentSpeech(lang, "A", 12, 3));
      expect(unclearSpeech(lang)).not.toMatch(/retest/);
    }
  });
  it("voice command picks the language", () => {
    expect(parseAddStudent("add Kavin tamil")?.lang).toBe("ta");
    expect(parseAddStudent("add Ravi telugu")?.lang).toBe("te");
    expect(parseAddStudent("add Sneha marathi")?.lang).toBe("mr");
    expect(romanize("தமிழ்")).toBe("tamil");
    expect(romanize("తెలుగు")).toBe("telugu");
  });
});
