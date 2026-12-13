import { describe, expect, it } from "vitest";
import { decodeParent, encodeParent, expiredParent, parentTip, type ParentSummary } from "./parentlink";

const s: ParentSummary = { n: "ಅನ್ವಿ", l: "kn", c: [{ d: "2026-12-01T10:00:00Z", w: 42, a: 88, v: "Paragraph" }], s: "ASER level: Word", t: "Read aloud 10 min" };

describe("parentlink", () => {
  it("round-trips unicode", () => {
    const enc = encodeParent(s);
    expect(enc).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeParent(enc)).toEqual({ ...s, x: expect.any(Number) });
  });
  it("expires after 30 days", () => {
    const t0 = Date.parse("2026-12-01T00:00:00Z");
    const enc = encodeParent(s, t0);
    expect(decodeParent(enc, t0 + 29 * 864e5)).not.toBeNull();
    expect(decodeParent(enc, t0 + 31 * 864e5)).toBeNull();
    expect(expiredParent(enc, t0 + 31 * 864e5)?.l).toBe("kn");
    expect(expiredParent(enc, t0)).toBeNull();
  });
  it("old links without expiry still work", () => {
    const bin = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)));
    const old = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(decodeParent(old, Date.now() + 1e12)).toEqual(s);
  });
  it("garbage -> null", () => {
    for (const g of ["", "!!!", "abc", encodeParent({} as ParentSummary)]) expect(decodeParent(g)).toBeNull();
  });
  it("rejects a new-word field that is not a count", () => {
    const bad = encodeParent({ ...s, nw: "x" as unknown as number });
    expect(decodeParent(bad)).toBeNull();
    expect(decodeParent(encodeParent({ ...s, nw: 3 }))?.nw).toBe(3);
  });
  it("tip prefers practiceWord", () => {
    expect(parentTip("ಕ್ಷೇತ್ರ", ["ಕ"])).toContain('"ಕ್ಷೇತ್ರ"');
    expect(parentTip("", ["ಕ"])).toContain("sounds: ಕ");
  });
});
