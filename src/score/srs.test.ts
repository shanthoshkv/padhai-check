import { describe, expect, it } from "vitest";
import { due, review } from "./srs";

describe("srs", () => {
  it("moves a correct card up and a miss back to box 1", () => {
    const card = { id: "a", box: 1, due: "2026-01-01" };
    expect(review(card, true, "2026-01-01")).toMatchObject({ box: 2, due: "2026-01-03" });
    expect(review({ ...card, box: 5 }, true, "2026-01-01").box).toBe(5);
    expect(review({ ...card, box: 4 }, false, "2026-01-01")).toMatchObject({ box: 1, due: "2026-01-02" });
  });
  it("returns cards due today or earlier", () => {
    const cards = [
      { box: 1, due: "2026-01-01" },
      { box: 2, due: "2026-01-03" },
    ];
    expect(due(cards, "2026-01-02")).toEqual([cards[0]]);
  });
});