import { describe, expect, it } from "vitest";
import { STORIES, storyFor } from "./stories";
import { tokenizePassage } from "./score/align";

describe("stories", () => {
  it("each has question, answer, picture, text", () => {
    for (const s of STORIES) {
      expect(s.questions.length, s.id).toBeGreaterThan(0);
      expect(s.questions[0].prompt, s.id).toBeTruthy();
      expect(s.answer, s.id).toBeTruthy();
      expect(s.pic, s.id).toBeTruthy();
      expect(tokenizePassage(s.text).length, s.id).toBeGreaterThan(3);
    }
  });
  it("4 levels per language, unique ids", () => {
    expect(new Set(STORIES.map((s) => s.id)).size).toBe(24);
    for (const lang of ["kn", "hi", "en", "ta", "te", "mr"] as const)
      expect(STORIES.filter((s) => s.lang === lang).map((s) => s.level)).toEqual(["words", "sentences", "paragraph", "story"]);
  });
  it("storyFor maps letters to words", () => {
    expect(storyFor("hi", "letters").level).toBe("words");
    expect(storyFor("en", "story").level).toBe("story");
  });
});
