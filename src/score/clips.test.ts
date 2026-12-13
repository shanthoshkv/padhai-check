import { describe, expect, it } from "vitest";
import { keptClipIds } from "./clips";

describe("clip cap", () => {
  it("keeps a short list", () => {
    expect(keptClipIds(["a", "b", "c", "d"])).toEqual({ keep: ["a", "b", "c", "d"], drop: [] });
  });
  it("keeps the first clip and the last three", () => {
    expect(keptClipIds(["a", "b", "c", "d", "e"])).toEqual({ keep: ["a", "c", "d", "e"], drop: ["b"] });
  });
});
