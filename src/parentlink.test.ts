import { describe, expect, it } from "vitest";
import { decodeParent, encodeParent, type ParentSummary } from "./parentlink";

const s: ParentSummary = { n: "ಅನ್ವಿ", l: "kn", c: [{ d: "2026-12-01T10:00:00Z", w: 42, a: 88, v: "Paragraph" }], s: "ASER level: Word", t: "Read aloud 10 min" };

describe("parentlink", () => {
  it("round-trips unicode", () => {
    const enc = encodeParent(s);
    expect(enc).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeParent(enc)).toEqual(s);
  });
  it("garbage -> null", () => {
    for (const g of ["", "!!!", "abc", encodeParent({} as ParentSummary)]) expect(decodeParent(g)).toBeNull();
  });
});
