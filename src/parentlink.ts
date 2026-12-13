import type { Lang } from "./types";

export interface ParentSummary {
  n: string; // first name only
  l: Lang;
  c: { d: string; w: number; a: number; v: string }[]; // date ISO, wcpm, accuracy 0-100, level label
  s: string; // ASER line
  t: string; // practice tip
  x?: number; // expiry, epoch ms; missing on old links (never expire)
}

export const LINK_DAYS = 30;

export function encodeParent(s: ParentSummary, now = Date.now()): string {
  const bin = String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ ...s, x: now + LINK_DAYS * 864e5 })));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function parse(p: string): ParentSummary | null {
  try {
    const bin = atob(p.replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    const ok =
      typeof o.n === "string" && typeof o.l === "string" && typeof o.s === "string" && typeof o.t === "string" &&
      (o.x === undefined || typeof o.x === "number") &&
      Array.isArray(o.c) &&
      o.c.every((x: ParentSummary["c"][number]) => x && typeof x.d === "string" && typeof x.w === "number" && typeof x.a === "number" && typeof x.v === "string");
    return ok ? o : null;
  } catch {
    return null;
  }
}

const expired = (s: ParentSummary, now: number) => s.x !== undefined && now > s.x;

/** Valid, unexpired link or null. */
export function decodeParent(p: string, now = Date.now()): ParentSummary | null {
  const s = parse(p);
  return s && !expired(s, now) ? s : null;
}

/** The summary if the link is well-formed but past its expiry (to show a message in its language), else null. */
export function expiredParent(p: string, now = Date.now()): ParentSummary | null {
  const s = parse(p);
  return s && expired(s, now) ? s : null;
}

/** Parent practice tip: prefer the attempt's practiceWord, else problem sounds, else a generic line. */
export function parentTip(practiceWord: string | undefined, problemSounds: string[]): string {
  if (practiceWord) return `Read aloud together for 10 minutes. Practise the word "${practiceWord}" until it is easy.`;
  if (problemSounds.length) return `Read aloud together for 10 minutes. Practise the sounds: ${problemSounds.join(", ")}.`;
  return "Read aloud together for 10 minutes every day.";
}
