import { expect, it } from "vitest";
import { csvCell, manualAttempt, parseEntry } from "./manual";

it("turns typed numbers into a check", () => {
  const a = manualAttempt("s1", "2026-12-13", 42, 90);
  expect([a.wcpm, a.accuracy, a.at.slice(0, 10), a.source]).toEqual([42, 0.9, "2026-12-13", "check"]);
});

it("reads a spoken entry", () => {
  const ravi = { id: "s1", name: "Ravi", aliases: ["ravi"], lang: "kn" as const, problemSounds: [] };
  const got = parseEntry("Ravi 45 words 90 percent", [ravi]);
  expect([got?.student.id, got?.wcpm, got?.accuracy]).toEqual(["s1", 45, 90]);
  expect(parseEntry("Ravi 45 words", [ravi])).toBeNull();
  expect(csvCell('=a"b')).toBe(`"'=a""b"`);
});
