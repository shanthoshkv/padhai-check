import { expect, it } from "vitest";
import type { DB } from "../types";
import { addVisit, canSee, chapterFor, isHoliday, issuePin, loadSampleBlock, markQuiet, pinOk, schoolCodeOf, signChapter, signIn, submitWeek, type NationalDB } from "./national";

const NOW = new Date(2026, 9, 9, 12, 0, 0);

function store(): NationalDB {
  const signed = signIn({ provisions: [], packets: [], visits: [], audit: [], pins: [], signed: [] }, "national", "*", "N", NOW);
  return loadSampleBlock(signed.store, signed.session, NOW).store;
}

function liveClass(udise: string): DB {
  return {
    version: 1,
    demoMode: false,
    students: [{ id: "s1", name: "Asha", aliases: [], lang: "kn", problemSounds: [] }],
    passages: [],
    attempts: [{
      id: "a1", studentId: "s1", passageId: "p", at: NOW.toISOString(), words: [], unclear: false,
      accuracy: 0.9, correctWords: 9, reached: 10, wcpm: 40, spanSec: 60, hesitations: 0,
      style: "word", punctuation: { hit: 0, total: 0 }, pitch: "none", comprehension: null,
      diagnosis: null, levelAssigned: "words", alignment: [], practiceWord: "", reviewed: true,
    }],
    notes: [], variants: [], visits: [], absences: [], practices: [],
    meta: { school: "GPS 1", className: "3A", grade: 3, teacher: "Meena", udise, state: "KA", readLang: "kn" },
  };
}

it("rejects a demo class and an unknown school", () => {
  const base = store();
  const demo = liveClass(base.provisions[0].udise);
  demo.demoMode = true;
  expect(submitWeek(base, demo, NOW).error).toMatch(/demo/i);
  const unknown = liveClass("99999999999");
  expect(submitWeek(base, unknown, NOW).error).toMatch(/state list/);
});

it("accepts a provisioned school and hides child names", () => {
  const base = store();
  const udise = base.provisions[0].udise;
  const done = submitWeek(base, liveClass(udise), NOW);
  expect(done.error).toBeUndefined();
  expect(done.packet?.schoolCode).toBe(schoolCodeOf(udise));
  expect(JSON.stringify(done.packet)).not.toContain("Asha");
  expect(done.packet?.teacherReviewed).toBe(1);
});

it("scopes reads and keeps scores read-only for admins", () => {
  const base = store();
  const packet = submitWeek(base, liveClass(base.provisions[0].udise), NOW).packet!;
  const block = signIn(base, "block", "Yelahanka", "BEO", NOW).session;
  const other = signIn(base, "block", "Some other block", "BEO", NOW).session;
  const auditor = signIn(base, "auditor", "*", "Audit", NOW).session;
  expect(canSee(block, packet)).toBe(true);
  expect(canSee(other, packet)).toBe(false);
  expect(canSee(auditor, packet)).toBe(false);
  expect(addVisit(base, block, packet.udise, "visited", NOW).error).toMatch(/cluster/);
});

it("lets a cluster write a visit and a state sign a chapter", () => {
  const base = store();
  const udise = base.provisions[30].udise;
  const cluster = signIn(base, "cluster", "Yelahanka-2", "CRC", NOW).session;
  const visited = addVisit(base, cluster, udise, "Heard class 3", NOW);
  expect(visited.error).toBeUndefined();
  expect(chapterFor(base, "TN").signed).toBe(false);
  const state = signIn(base, "state", "TN", "SCERT", NOW).session;
  const signed = signChapter(base, state, "TN", "SCERT reviewer", NOW);
  expect(chapterFor(signed.store, "TN").signed).toBe(true);
  expect(signChapter(base, state, "KA", "no", NOW).error).toMatch(/own state/);
});

it("issues a same-day PIN and skips a holiday Friday", () => {
  const base = store();
  const code = schoolCodeOf(base.provisions[0].udise);
  const hm = signIn(base, "hm", code, "Head", NOW).session;
  const issued = issuePin(base, hm, code, NOW);
  expect(pinOk(issued.store, code, issued.pin!, NOW)).toBe(true);
  expect(pinOk(issued.store, code, issued.pin!, new Date(2026, 9, 10))).toBe(false);
  expect(isHoliday("KA", new Date(2026, 9, 2))).toBe(true);
  expect(markQuiet("KA", undefined, new Date(2026, 9, 2))).toBe(false);
  expect(markQuiet("KA", undefined, new Date(2026, 9, 9))).toBe(true);
});
