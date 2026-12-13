import { NIPUN_WCPM } from "./score/aser";

export interface ChartPoint {
  at: string;
  wcpm: number;
  label: string;
}

export function ProgressChart({ points, target = NIPUN_WCPM }: { points: ChartPoint[]; target?: number }) {
  if (!points.length) return <p className="text-[16px]">No checks yet.</p>;
  const W = 320, H = 170, L = 30, R = 34, T = 14, B = 34;
  const max = Math.max(target + 10, ...points.map((p) => p.wcpm + 10));
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const date = (at: string) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Words per minute over time">
      <line x1={L} x2={L} y1={T} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="#1E7A48" strokeDasharray="5 4" />
      <text x={W - R} y={y(target) - 3} textAnchor="end" fontSize="10" fill="#1E7A48">Target {target}</text>
      <text x={L - 4} y={y(0) + 3} textAnchor="end" fontSize="10" fill="#1A1F2E">0</text>
      <polyline fill="none" stroke="#1F2F8F" strokeWidth="2.5" points={points.map((p, i) => `${x(i)},${y(p.wcpm)}`).join(" ")} />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.wcpm)} r="4" fill="#1F2F8F" />
          <text x={x(i)} y={y(p.wcpm) - 8} textAnchor="middle" fontSize="10" fontWeight="600" fill="#1A1F2E">{Math.round(p.wcpm)} {p.label}</text>
          <text x={x(i)} y={H - 14} textAnchor="middle" fontSize="10" fill="#1A1F2E">{date(p.at)}</text>
        </g>
      ))}
    </svg>
  );
}
