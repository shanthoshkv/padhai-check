import { describe, expect, it } from "vitest";
import { buildSeed } from "./seed";
import { compactDB } from "./storage";

const kb = (x: unknown) => JSON.stringify(x).length / 1024;
const strip = ({ words, alignment, ...rest }: { words: unknown; alignment: unknown }) => rest;

describe("compactDB", () => {
  const db = buildSeed();
  // a heavy class: 6 extra readings per student, older than the seed ones
  const extra = db.attempts.slice(0, 40).flatMap((a, i) =>
    Array.from({ length: 6 }, (_, k) => ({ ...a, id: `old-${i}-${k}`, at: new Date(+new Date(a.at) - (k + 1) * 864e5).toISOString() })),
  );
  const big = { ...db, attempts: [...db.attempts, ...extra] };
  const small = compactDB(big);

  it("shrinks substantially", () => {
    console.log("demo KB", kb(db).toFixed(0), "->", kb(compactDB(db)).toFixed(0), "| heavy KB", kb(big).toFixed(0), "->", kb(small).toFixed(0));
    expect(kb(small)).toBeLessThan(kb(big) * 0.75);
  });
  it("keeps latest 3 per student intact and old summaries unchanged", () => {
    const latest = new Set<string>();
    for (const s of big.students) {
      big.attempts.filter((a) => a.studentId === s.id).sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 3).forEach((a) => latest.add(a.id));
    }
    big.attempts.forEach((a, i) => {
      const b = small.attempts[i];
      if (latest.has(a.id)) expect(b).toEqual(a);
      else {
        expect(strip(b as never)).toEqual(strip(a as never));
        expect(b.alignment.map((t) => [t.word, t.status, t.teacherStatus, t.pauseHit])).toEqual(a.alignment.map((t) => [t.word, t.status, t.teacherStatus, t.pauseHit]));
      }
    });
  });
  it("is idempotent", () => expect(compactDB(small)).toEqual(small));
});
