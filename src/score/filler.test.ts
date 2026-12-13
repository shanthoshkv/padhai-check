import { describe, expect, it } from "vitest";
import { countFillers } from "./filler";

describe("countFillers", () => {
  it("counts en fillers incl. two-word", () => {
    const r = countFillers("Um so you know I mean it is basically fine".split(" "), "en");
    expect(r.count).toBe(4);
    expect(r.list).toContain("you know");
  });
  it("is conservative with like/so", () => {
    expect(countFillers(["I", "like", "it", "so", "much"], "en").count).toBe(0);
    expect(countFillers("like like like".split(" "), "en").count).toBe(3);
  });
  it("hi and kn", () => {
    expect(countFillers(["matlab", "woh", "ghar"], "hi").count).toBe(2);
    expect(countFillers(["ಅದು", "ಮನೆ", "ಅಂದರೆ"], "kn").count).toBe(2);
  });
});
