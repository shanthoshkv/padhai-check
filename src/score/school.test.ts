import { describe, expect, it } from "vitest";
import { buildSeed, classDB } from "../seed";
import { schoolSpecs } from "../synth";
import { classCsv, demoDistrict, districtCsv, median, parseSchoolFile, rollup, schoolFile, summarizeClass } from "./school";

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

describe("class distribution and csv", () => {
  const district = demoDistrict(Date.UTC(2026, 5, 1));
  it("distribution is anonymous and consistent", () => {
    const names = classDB(schoolSpecs(0)[0], Date.UTC(2026, 5, 1)).students.map((s) => s.name);
    const json = JSON.stringify(district.flatMap((s) => s.classes.map((c) => c.dist)));
    expect(names.length).toBeGreaterThan(5);
    for (const n of names) expect(json).not.toContain(n);
    for (const c of district.flatMap((s) => s.classes)) {
      expect(c.dist!.wcpm.reduce((a, b) => a + b, 0)).toBe(c.assessed);
      expect(c.dist!.unheard7).toBeLessThanOrEqual(c.children);
    }
  });
  it("old summaries without dist still parse", () => {
    const { dist: _d, ...old } = district[0].classes[0];
    const back = parseSchoolFile(JSON.stringify({ kind: "padhai-school", version: 1, school: "S", classes: [old] }));
    expect(back?.classes[0].dist).toBeUndefined();
    expect(back?.classes[0].assessed).toBe(old.assessed);
  });
  it("classCsv has one row per class with named columns", () => {
    const lines = classCsv(district).split("\n");
    expect(lines[0]).toBe("udise_code,school,class,grade,children_assessed,pct_beginner,pct_letter,pct_word,pct_paragraph,pct_story,median_wcpm,pct_meeting_nipun_target,first_check_date,last_check_date");
    expect(lines.length - 1).toBe(district.reduce((n, s) => n + s.classes.length, 0));
    const first = lines[1].split(",");
    expect(first[0]).toBe(district[0].udise);
    expect(+first[4]).toBe(district[0].classes[0].assessed);
    expect(first.length).toBe(14);
  });
});
