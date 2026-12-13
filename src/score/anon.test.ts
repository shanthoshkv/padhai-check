import { expect, it } from "vitest";
import type { DB } from "../types";
import { anonCsv } from "./anon";

it("has no names, ids or exact dates", () => {
  const db = {
    students: [{ id: "stu-77", name: "Lakshmi Devi", lang: "kn" }],
    passages: [{ id: "p-secret", lang: "kn", level: "story", grade: 3 }],
    attempts: [{ studentId: "stu-77", passageId: "p-secret", at: "2026-03-14T10:00:00Z", wcpm: 42, accuracy: 0.9, levelAssigned: "story" }],
    meta: { grade: 3 },
  } as unknown as DB;
  const csv = anonCsv(db, "salt");
  for (const bad of ["Lakshmi", "stu-77", "p-secret", "03-14"]) expect(csv).not.toContain(bad);
  expect(csv).toContain("2026-03");
  expect(anonCsv(db, "salt")).toBe(csv);
  expect(anonCsv(db, "other")).not.toBe(csv);
});
