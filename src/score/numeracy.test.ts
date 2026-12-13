import { expect, it } from "vitest";
import { makeRound, parseSpokenNumber as p } from "./numeracy";

it("parses digits, en, hi, kn", () => {
  expect(p("it is 12", "en")).toBe(12);
  expect(p("१२", "hi")).toBe(12);
  expect(p("one hundred and twenty three", "en")).toBe(123);
  expect(p("twenty one", "en")).toBe(21);
  expect(p("एक सौ पाँच", "hi")).toBe(105);
  expect(p("बयालीस", "hi")).toBe(42);
  expect(p("ek", "hi")).toBe(1);
  expect(p("ಒಂದು", "kn")).toBe(1);
  expect(p("ನೂರು ಐದು", "kn")).toBe(105);
  expect(p("ಇಪ್ಪತ್ತು", "kn")).toBe(20);
  expect(p("hmm", "en")).toBeNull();
});

it("round has 10 items", () => {
  expect(makeRound()).toHaveLength(10);
});
