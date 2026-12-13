import { expect, it } from "vitest";
import { buildClass, CLASSES, densify } from "./classes";
import { buildPassages } from "./seed";

it("builds every class with unique names and a dense history", () => {
  const passages = buildPassages();
  for (const spec of CLASSES) {
    const db = buildClass(spec, passages);
    expect(db.students.length).toBeGreaterThan(27);
    expect(new Set(db.students.map((s) => s.name)).size).toBe(db.students.length);
    expect(db.attempts.length / db.students.length).toBeGreaterThan(5);
    expect(densify(db)).toBe(db);
  }
});
