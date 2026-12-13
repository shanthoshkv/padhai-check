import { describe, expect, it } from "vitest";
import { anomalyFlags } from "./anomaly";
import type { ClassSummary } from "./school";

const base: ClassSummary = { school: "S", className: "3A", teacher: "", grade: 3, children: 20, assessed: 20, atNipun: 10, recent: 20, medianWcpm: 50, topDiagnosis: null, lastActivity: "2026-02-01T00:00:00Z", aser: [0, 0, 0, 0, 0], attention: [] };

describe("anomalyFlags", () => {
  it("clean class", () => expect(anomalyFlags(base)).toEqual([]));
  it("jump > 25 in 30 days", () => {
    expect(anomalyFlags({ ...base, medianWcpm: 80 }, { medianWcpm: 50, at: "2026-01-15T00:00:00Z" })).toHaveLength(1);
    expect(anomalyFlags({ ...base, medianWcpm: 55 }, { medianWcpm: 50, at: "2026-01-15T00:00:00Z" })).toEqual([]);
  });
  it("sustained > 3/week", () => {
    expect(anomalyFlags({ ...base, medianWcpm: 70 }, { medianWcpm: 50, at: "2025-12-18T00:00:00Z" })).toHaveLength(1);
    expect(anomalyFlags({ ...base, medianWcpm: 56 }, { medianWcpm: 50, at: "2025-12-18T00:00:00Z" })).toEqual([]);
  });
  it("jump rules read the class's own history", () => {
    const at = (d: string) => +new Date(d);
    const history = (w: number) => [{ at: at("2026-01-15T00:00:00Z"), medianWcpm: 50 }, { at: at("2026-02-01T00:00:00Z"), medianWcpm: w }];
    expect(anomalyFlags({ ...base, medianWcpm: 80, history: history(80) })).toHaveLength(1);
    expect(anomalyFlags({ ...base, medianWcpm: 55, history: history(55) })).toEqual([]);
    expect(anomalyFlags({ ...base, medianWcpm: 80, history: history(80) }, { medianWcpm: 78, at: "2026-01-15T00:00:00Z" })).toEqual([]);
  });
  it("100% at NIPUN needs n>=10", () => {
    expect(anomalyFlags({ ...base, atNipun: 20 })).toHaveLength(1);
    expect(anomalyFlags({ ...base, assessed: 9, atNipun: 9 })).toEqual([]);
  });
  it("identical scores", () => {
    const attention = Array(5).fill({ name: "x", wcpm: 50, level: "Word", diagnosis: null });
    expect(anomalyFlags({ ...base, attention })).toHaveLength(1);
  });
});
