import { describe, expect, it } from "vitest";
import { demoDistrict } from "./school";
import { nipunTarget } from "./aser";
import { SAMPLE_UDISE, STATES, districtStats, stateStats, lowestDistricts, LATEST, UDISE_RE, reporting, vskExport } from "./gov";

describe("gov", () => {
  it("nipunTarget is grade-aware with a default", () => {
    expect(nipunTarget(3)).toBe(60);
    expect(nipunTarget(2)).toBeLessThan(60);
    expect(nipunTarget()).toBe(60);
  });

  it("sample udise codes are 11 digits and unique", () => {
    expect(SAMPLE_UDISE.length).toBe(40);
    expect(SAMPLE_UDISE.every((u) => UDISE_RE.test(u))).toBe(true);
    expect(new Set(SAMPLE_UDISE).size).toBe(40);
  });

  it("vsk export shape", () => {
    const schools = demoDistrict();
    const rows = vskExport(schools);
    expect(rows.length).toBe(schools.reduce((n, s) => n + s.classes.length, 0));
    expect(Object.keys(rows[0]).sort()).toEqual(
      ["assessed", "aserCounts", "atNipun", "block", "district", "generatedAt", "grade", "state", "udise"].sort(),
    );
    expect(reporting(schools)).toBe(schools.length);
  });

  it("districtStats is deterministic, bounded, aser sums to 100", () => {
    const a = districtStats("558", "KA");
    expect(districtStats("558", "KA")).toEqual(a);
    const base = STATES.find((s) => s[0] === "KA")![4];
    expect(Math.abs(a.pctAtNipun - base)).toBeLessThanOrEqual(12);
    expect(a.aser.reduce((x, y) => x + y, 0)).toBe(100);
    expect(a.aser.length).toBe(5);
    expect(a.schools).toBeGreaterThanOrEqual(80);
    expect(a.schools).toBeLessThanOrEqual(2500);
  });

  it("time-lapse ramps up, latest month is unchanged, deterministic", () => {
    const a = districtStats("519", "AP", 0).pctAtNipun, b = districtStats("519", "AP").pctAtNipun;
    expect(b - a).toBeGreaterThan(12);
    expect(districtStats("519", "AP", LATEST)).toEqual(districtStats("519", "AP"));
    expect(stateStats("KA").pctAtNipun).toBe(52);
    for (let m = 1; m <= LATEST; m++) expect(stateStats("UP", m).pctAtNipun).toBeGreaterThanOrEqual(stateStats("UP", m - 1).pctAtNipun - 1);
  });

  it("lowestDistricts returns 10 sorted ascending, filterable by state", () => {
    const all = lowestDistricts("nipun", LATEST);
    expect(all.length).toBe(10);
    expect(all.map((r) => r.value)).toEqual([...all.map((r) => r.value)].sort((x, y) => x - y));
    expect(lowestDistricts("wcpm", 3, "KA").every((r) => r.state === "KA")).toBe(true);
  });
});
