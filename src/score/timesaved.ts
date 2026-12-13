import type { Attempt } from "../types";

// ASSUMPTIONS to calibrate with real teachers (minutes).
const PAPER_PER_CHILD = 4; // 1 min read + timing, counting errors, writing on the sheet
const PAPER_PER_ROUND = 15; // compiling the class sheet, once per class per round
const APP_PER_CHILD = 1.5;

/** A "round" = one calendar day with at least one check. */
export function timeSaved(attempts: Pick<Attempt, "at" | "source">[]) {
  const checks = attempts.filter((a) => a.source !== "practice");
  const rounds = new Set(checks.map((a) => a.at.slice(0, 10))).size;
  const paperMin = checks.length * PAPER_PER_CHILD + rounds * PAPER_PER_ROUND;
  const appMin = checks.length * APP_PER_CHILD;
  return { paperMin, appMin, savedMin: paperMin - appMin };
}

export function hm(min: number): string {
  const m = Math.round(min);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}
