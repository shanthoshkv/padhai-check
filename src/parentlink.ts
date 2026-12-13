import type { Lang } from "./types";

export interface ParentSummary {
  n: string; // first name only
  l: Lang;
  c: { d: string; w: number; a: number; v: string }[]; // date ISO, wcpm, accuracy 0-100, level label
  s: string; // ASER line
  t: string; // practice tip
}

export function encodeParent(s: ParentSummary): string {
  const bin = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeParent(p: string): ParentSummary | null {
  try {
    const bin = atob(p.replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    const ok =
      typeof o.n === "string" && typeof o.l === "string" && typeof o.s === "string" && typeof o.t === "string" &&
      Array.isArray(o.c) &&
      o.c.every((x: ParentSummary["c"][number]) => x && typeof x.d === "string" && typeof x.w === "number" && typeof x.a === "number" && typeof x.v === "string");
    return ok ? o : null;
  } catch {
    return null;
  }
}

/** Parent practice tip: prefer the attempt's practiceWord, else problem sounds, else a generic line. */
export function parentTip(practiceWord: string | undefined, problemSounds: string[]): string {
  if (practiceWord) return `Read aloud together for 10 minutes. Practise the word "${practiceWord}" until it is easy.`;
  if (problemSounds.length) return `Read aloud together for 10 minutes. Practise the sounds: ${problemSounds.join(", ")}.`;
  return "Read aloud together for 10 minutes every day.";
}
