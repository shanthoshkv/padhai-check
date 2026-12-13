import { describe, expect, it } from "vitest";
import type { Attempt } from "../types";
import { passport } from "./passport";

const a = (i: number, wcpm: number, level: Attempt["levelAssigned"] = "words", accuracy = 0.9) =>
  ({ id: `${i}`, at: `2026-01-0${i}`, wcpm, levelAssigned: level, accuracy }) as Attempt;
const got = (s: ReturnType<typeof passport>, id: string) => s.find((x) => x.id === id)?.at;

describe("passport", () => {
  it("earns stamps with first date", () => {
    const s = passport([a(1, 20), a(2, 32, "paragraph"), a(3, 45, "paragraph"), a(4, 62, "story")], 3);
    expect(got(s, "aser-Word")).toBe("2026-01-01");
    expect(got(s, "aser-Paragraph")).toBe("2026-01-02");
    expect(got(s, "aser-Story")).toBe("2026-01-04");
    expect(got(s, "nipun")).toBe("2026-01-04");
    expect(got(s, "gain-10")).toBe("2026-01-02");
    expect(got(s, "gain-20")).toBe("2026-01-03");
    expect(got(s, "streak")).toBe("2026-01-04");
  });
  it("empty and flat earn nothing", () => {
    expect(passport([]).every((x) => !x.at)).toBe(true);
    expect(got(passport([a(1, 20, "letters", 0.5), a(2, 20, "letters", 0.5)]), "streak")).toBeUndefined();
  });
});
