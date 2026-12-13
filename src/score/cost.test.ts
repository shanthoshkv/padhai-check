import { describe, expect, it } from "vitest";
import { costPerChild, inr } from "./cost";

describe("costPerChild", () => {
  it("math", () => {
    const c = costPerChild(100);
    expect(c.app).toBeCloseTo(40 + 30, 5); // 12000/3/100 + 1.5/60*400*3
    expect(c.paper).toBeCloseTo(15 + 80, 5);
    expect(c.survey).toBe(150);
  });
  it("formats en-IN", () => expect(inr(123456)).toBe("₹1,23,456"));
});
