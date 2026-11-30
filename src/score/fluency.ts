import type { AlignedToken, ReadingStyle } from "../types";

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function markFluency(alignment: AlignedToken[]): {
  hesitations: number;
  style: ReadingStyle;
  spanSec: number;
} {
  const gaps: number[] = [];
  let hesitations = 0;
  let previous: AlignedToken | null = null;
  for (const token of alignment) {
    if (token.start == null || token.end == null || token.status === "unread") continue;
    if (previous && previous.end != null) {
      const gap = token.start - previous.end;
      gaps.push(gap);
      if (gap > 1.5) {
        token.hesitationBefore = true;
        hesitations += 1;
      }
    }
    previous = token;
  }
  const heard = alignment.filter((token) => token.start != null && token.end != null && token.status !== "unread");
  let spanSec = 0.3;
  if (heard.length >= 2) {
    spanSec = Math.min(60, Math.max(0.3, heard[heard.length - 1].end! - heard[0].start!));
  } else if (heard.length === 1) {
    spanSec = Math.max(0.3, heard[0].end! - heard[0].start!);
  }
  const mid = median(gaps);
  const style: ReadingStyle = gaps.length === 0 ? "phrase" : mid < 0.35 ? "phrase" : mid > 0.7 ? "word" : "mixed";
  return { hesitations, style, spanSec };
}
