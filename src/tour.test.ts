import { describe, expect, it } from "vitest";
import { parseHash } from "./router";
import { clampStep, STEPS } from "./tour";

describe("tour", () => {
  it("every step is a real route", () => {
    for (const s of STEPS) expect(parseHash(s.hash).name).not.toBe("launch");
    expect(parseHash("#/tour").name).toBe("tour");
  });
  it("clamps step index", () => {
    expect([clampStep(-3), clampStep(2), clampStep(99), clampStep(NaN)]).toEqual([0, 2, STEPS.length, 0]);
  });
});
