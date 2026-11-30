import type { AlignedToken, Pitch } from "../types";

export function markPauses(alignment: AlignedToken[]): { hit: number; total: number } {
  let hit = 0;
  let total = 0;
  for (let i = 0; i < alignment.length; i++) {
    const token = alignment[i];
    if (!token.punct || token.status === "unread") {
      token.pauseHit = null;
      continue;
    }
    total += 1;
    if (token.end == null) {
      token.pauseHit = false;
      continue;
    }
    let nextStart: number | undefined;
    for (let j = i + 1; j < alignment.length; j++) {
      const next = alignment[j];
      if (next.start != null && next.status !== "unread") {
        nextStart = next.start;
        break;
      }
    }
    if (nextStart == null) {
      token.pauseHit = token.punct !== ",";
    } else {
      const gap = nextStart - token.end;
      token.pauseHit = token.punct === "," ? gap >= 0.2 && gap <= 0.8 : gap >= 0.45;
    }
    if (token.pauseHit) hit += 1;
  }
  return { hit, total };
}

export function pitchLabel(alignment: AlignedToken[]): Pitch {
  const questions = alignment.filter((token) => token.punct === "?" && token.status !== "unread");
  if (!questions.length) return "none";
  return questions.some((token) => token.pitchRise) ? "rose" : "flat";
}
