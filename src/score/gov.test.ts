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

  it("district figures are the published state survey, and the home district keeps the demo schools", () => {
    const a = districtStats("558", "KA");
    expect(districtStats("558", "KA")).toEqual(a);
    expect(a.pctAtNipun).toBe(STATES.find((s) => s[0] === "KA")![4]);
    expect(a.aser.reduce((x, y) => x + y, 0)).toBe(100);
    expect(a.schools).toBe(0);
    const home = districtStats("572", "KA");
    expect(home.schools).toBeGreaterThan(0);
    expect(home.pctAtNipun).not.toBe(a.pctAtNipun);
  });

  it("state figures are ASER 2024 and do not change by month", () => {
    expect(stateStats("KA").pctAtNipun).toBe(15.4);
    expect(stateStats("KA", 0)).toEqual(stateStats("KA", LATEST));
    expect(stateStats("UP").avgWcpm).toBe(31.6);
    expect(stateStats("HP").storyPct).toBe(70.1);
    expect(stateStats("ML").reportingPct).toBe(38.4);
    expect(stateStats("GA").pctAtNipun).toBeNaN();
  });

  it("lowestDistricts returns 10 sorted ascending, filterable by state", () => {
    const all = lowestDistricts("nipun", LATEST);
    expect(all.length).toBe(10);
    expect(all.map((r) => r.value)).toEqual([...all.map((r) => r.value)].sort((x, y) => x - y));
    expect(lowestDistricts("wcpm", 3, "KA").every((r) => r.state === "KA")).toBe(true);
  });
});
