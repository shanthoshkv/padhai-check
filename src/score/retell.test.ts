import { expect, it } from "vitest";
import { retellScore } from "./retell";
import type { Passage } from "../types";

const p: Passage = {
  id: "p", lang: "en", level: "story", title: "t",
  text: "Mother brought water to the garden. Ravi planted flowers.",
  questions: [{ prompt: "Where?", keywords: ["garden"] }],
};

it("scores coverage", () => {
  expect(retellScore("mother brought water to the garden and ravi planted flowers", p)).toBe(1);
  expect(retellScore("hmm", p)).toBe(0);
  const half = retellScore("mother brought water", p);
  expect(half).toBeGreaterThan(0);
  expect(half).toBeLessThan(1);
});
