import { describe, expect, it } from "vitest";
import { feedback, measureSpeaking } from "./speaking";

const word = (text: string, start: number) => ({ text, start, end: start + 0.3 });

describe("speaking feedback", () => {
  it("handles silence", () => {
    const measures = measureSpeaking({ words: [], lang: "en" });
    expect(feedback(measures, 2)).toEqual({ praise: "You started", tip: "Say a few words next time" });
  });
  it("praises many different words", () => {
    const words = ["sun", "tree", "bird", "road", "shop", "bus", "book", "rain"].map((text, i) => word(text, i));
    expect(feedback(measureSpeaking({ words, lang: "en" }), 5).praise).toBe("You used many different words");
  });
  it("tips fillers", () => {
    const words = ["um", "the", "um", "sun", "um", "is", "up"].map((text, i) => word(text, i * 0.5));
    expect(feedback(measureSpeaking({ words, lang: "en" }), 6).tip).toBe("Leave out um and uh");
  });
  it("tips immediate repeats", () => {
    const words = ["bus", "bus", "bus", "goes"].map((text, i) => word(text, i));
    expect(feedback(measureSpeaking({ words, lang: "en" }), 4).tip).toBe("Say the next idea, not the same word");
  });
  it("praises a steady short talk", () => {
    const words = ["I", "see", "a", "bus"].map((text, i) => word(text, i * 0.4));
    expect(feedback(measureSpeaking({ words, lang: "en" }), 3).praise).toBe("You kept going");
  });
  it("praises a covered idea", () => {
    const words = ["the", "market", "was", "busy"].map((text, i) => word(text, i));
    const measures = measureSpeaking({ words, lang: "en", keys: ["market"] });
    expect(feedback(measures, 7).praise).toBe("You covered the main idea");
    expect(measures.ideas).toBe(1);
  });
});
