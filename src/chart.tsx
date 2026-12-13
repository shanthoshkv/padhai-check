import { NIPUN_WCPM } from "./score/aser";

export interface ChartPoint {
  at: string;
  wcpm: number;
  label: string;
}

export interface Placed {
  ly: number;
  anchor: "start" | "middle" | "end";
}

const CHAR_W = 5.8; // approx glyph width at fontSize 10

/** Put each point label above its dot, or below if that hits the target label or leaves the plot. */
export function placeLabels(
  pts: { x: number; y: number; text: string }[],
  target: { x: number; y: number; text: string },
  box: { left: number; right: number; top: number; bottom: number; width: number },
): Placed[] {
  const tw = target.text.length * CHAR_W;
  const tRect = { x0: box.left + 4, x1: box.left + 4 + tw, y0: target.y - 13, y1: target.y };
  return pts.map((p) => {
    const w = p.text.length * CHAR_W;
    const anchor: Placed["anchor"] = p.x - w / 2 < 2 ? "start" : p.x + w / 2 > box.width - 2 ? "end" : "middle";
    const x0 = anchor === "start" ? p.x : anchor === "end" ? p.x - w : p.x - w / 2;
    const ok = (ly: number) =>
      ly - 10 >= box.top - 4 && ly <= box.bottom - 3 && !(x0 < tRect.x1 && x0 + w > tRect.x0 && ly - 10 < tRect.y1 && ly > tRect.y0);
    const ly = [p.y - 8, p.y + 17].find(ok) ?? p.y - 8;
    return { ly, anchor };
  });
}

export function ProgressChart({ points, target = NIPUN_WCPM }: { points: ChartPoint[]; target?: number }) {
  if (!points.length) return <p className="text-[16px]">No checks yet.</p>;
  const W = 320, H = 170, L = 30, R = 34, T = 14, B = 34;
  const max = Math.max(target + 10, ...points.map((p) => p.wcpm + 10));
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const date = (at: string) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const placed = placeLabels(
    points.map((p, i) => ({ x: x(i), y: y(p.wcpm), text: `${Math.round(p.wcpm)} ${p.label}`.trim() })),
    { x: 0, y: y(target), text: `Target ${target}` },
    { left: L, right: W - R, top: T, bottom: H - B, width: W },
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[480px]" overflow="hidden" role="img" aria-label="Words per minute over time">
      <line x1={L} x2={L} y1={T} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="#1E7A48" strokeDasharray="5 4" />
      <text x={L + 4} y={y(target) - 3} textAnchor="start" fontSize="10" fill="#1E7A48">Target {target}</text>
      <text x={L - 4} y={y(0) + 3} textAnchor="end" fontSize="10" fill="#1A1F2E">0</text>
      <polyline fill="none" stroke="#1F2F8F" strokeWidth="2.5" points={points.map((p, i) => `${x(i)},${y(p.wcpm)}`).join(" ")} />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.wcpm)} r="4" fill="#1F2F8F" />
          <text x={x(i)} y={placed[i].ly} textAnchor={placed[i].anchor} fontSize="10" fontWeight="600" fill="#1A1F2E">{Math.round(p.wcpm)} {p.label}</text>
          <text x={x(i)} y={H - 14} textAnchor="middle" fontSize="10" fill="#1A1F2E">{date(p.at)}</text>
        </g>
      ))}
    </svg>
  );
}
