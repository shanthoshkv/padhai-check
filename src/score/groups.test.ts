import { describe, expect, it } from "vitest";
import { groupByNeed, pairReaders, soundOfWeek } from "./groups";
import type { Passage, Student } from "../types";

const st = (id: string, problemSounds: string[] = []): Student => ({ id, name: id, aliases: [], lang: "kn", problemSounds });
const row = (s: Student, diagnosis: any, wcpm: number | null) => ({ student: s, diagnosis, wcpm });

describe("groups", () => {
  it("groups by diagnosis, skips unchecked", () => {
    const g = groupByNeed([row(st("a", ["ಷ"]), "decoding", 10), row(st("b", ["ಷ"]), "decoding", 20), row(st("c"), "speed", 30), row(st("d"), null, null)]);
    expect(g.map((x) => x.diagnosis)).toEqual(["decoding", "speed"]);
    expect(g[0].sound).toBe("ಷ");
    expect(g[0].plan).toHaveLength(3);
  });
  it("pairs strong with weak avoiding sound overlap", () => {
    const a = st("a", ["ಷ"]), b = st("b"), w = st("w", ["ಷ"]), x = st("x");
    const p = pairReaders([row(a, "speed", 90), row(b, "speed", 80), row(w, "decoding", 5), row(x, "decoding", 10)]);
    expect(p[0]).toMatchObject({ weak: w, strong: b, focus: "ಷ" });
    expect(p[1].strong).toBe(a);
  });
  it("sound of week", () => {
    const ps = [{ text: "ಷಟ್ ಕಲ್ಲು, ಷಣ್ಮುಖ." }] as Passage[];
    const s = soundOfWeek([st("a", ["ಷ"]), st("b", ["ಷ", "ಳ"]), st("c", ["ಳ"])], ps);
    expect(s?.sound).toBe("ಷ");
    expect(s?.count).toBe(2);
    expect(s?.words).toContain("ಷಟ್");
    expect(soundOfWeek([], ps)).toBeNull();
  });
});
