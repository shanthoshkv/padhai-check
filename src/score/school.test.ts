import { describe, expect, it } from "vitest";
import { buildSeed } from "../seed";
import { districtCsv, median, parseSchoolFile, rollup, schoolFile, summarizeClass } from "./school";

describe("school aggregation", () => {
  it("summarizes the seed class", () => {
    const c = summarizeClass(buildSeed());
    expect(c.children).toBe(buildSeed().students.length);
    expect(c.assessed).toBeGreaterThan(0);
    expect(c.aser.reduce((a, b) => a + b, 0)).toBe(c.assessed);
    expect(c.attention.length).toBeLessThanOrEqual(5);
    expect(c.className).toBe("3B");
  });

  it("median and rollup", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    const a = summarizeClass(buildSeed());
    const r = rollup([a, a]);
    expect(r.children).toBe(a.children * 2);
    expect(r.atNipun).toBe(a.atNipun * 2);
  });

  it("round-trips a school file and rejects malformed ones", () => {
    const a = summarizeClass(buildSeed());
    const back = parseSchoolFile(schoolFile("S", [a]));
    expect(back?.classes[0].assessed).toBe(a.assessed);
    expect(parseSchoolFile("not json")).toBeNull();
    expect(parseSchoolFile('{"kind":"padhai-school","version":1,"classes":[{"className":3,"aser":[1]}]}')).toBeNull();
    expect(parseSchoolFile('{"kind":"other","version":1,"classes":[]}')).toBeNull();
  });

  it("neutralizes formulas in csv", () => {
    const a = summarizeClass(buildSeed());
    const csv = districtCsv([{ kind: "padhai-school", version: 1, school: "=cmd", classes: [a] }]);
    expect(csv.split("\n")[1].startsWith("'=cmd")).toBe(true);
  });
});
