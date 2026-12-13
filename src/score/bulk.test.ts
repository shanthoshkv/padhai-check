import { describe, expect, it } from "vitest";
import { bulkFirst, bulkHash, bulkNext, bulkProgress } from "./bulk";
import { commandLabel, commandRoute } from "./dispatch";
import { labelled, placeLabels } from "../chart";
import type { Student } from "../types";

const S = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), aliases: [], lang: "en", problemSounds: [] }) as unknown as Student);

describe("bulk", () => {
  it("skips absent and ends", () => {
    const absent = new Set(["a", "c"]);
    expect(bulkFirst(S, absent)).toBe(1);
    expect(bulkNext(S, absent, 1)).toBe(3);
    expect(bulkNext(S, absent, 3)).toBe(-1);
    expect(bulkProgress(S, absent, 3)).toEqual({ done: 1, total: 2 });
    expect(bulkHash(S, 1)).toBe("#/test?bulk=1&i=1&student=b");
  });
});

describe("dispatch", () => {
  it("maps kinds to routes", () => {
    expect(commandRoute({ kind: "open", to: "#/school", label: "school report" }, null)).toBe("#/school");
    expect(commandRoute({ kind: "next" }, "x")).toBe("#/test?student=x");
    expect(commandRoute({ kind: "next" }, null)).toBeNull();
    expect(commandRoute({ kind: "weak" }, "x")).toBeNull();
    expect(commandLabel({ kind: "absent", student: S[0] })[1]).toEqual({ n: "A" });
  });
});

describe("placeLabels", () => {
  const box = { left: 30, right: 286, top: 14, bottom: 136, width: 320 };
  it("flips below when above hits the target label, and stays inside", () => {
    const [p] = placeLabels([{ x: 40, y: 60, text: "55 Story" }], { x: 0, y: 55, text: "Target 60" }, box);
    expect(p.ly).toBe(77);
    const [q] = placeLabels([{ x: 30, y: 130, text: "5 Word" }], { x: 0, y: 20, text: "Target 60" }, box);
    expect(q.anchor).toBe("middle");
    expect(q.ly).toBe(122);
    const [r] = placeLabels([{ x: 5, y: 100, text: "40 Story" }], { x: 0, y: 20, text: "Target 60" }, box);
    expect(r.anchor).toBe("start");
  });
});

it("thins chart labels but keeps first and last", () => {
  expect(labelled(3)).toEqual([0, 1, 2]);
  expect(labelled(20)).toEqual([0, 6, 13, 19]);
});
