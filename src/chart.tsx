import { useState } from "react";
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

/** At most `max` evenly spaced indices, always with the first and last, so labels never collide. */
export function labelled(n: number, max = 4): number[] {
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  return Array.from({ length: max }, (_, k) => Math.round((k * (n - 1)) / (max - 1)));
}

function Tip({ cx, cy, width, text }: { cx: number; cy: number; width: number; text: string }) {
  const w = text.length * CHAR_W + 12;
  const left = Math.min(Math.max(cx - w / 2, 1), width - w - 1);
  const top = cy > 34 ? cy - 30 : cy + 10;
  return (
    <g pointerEvents="none" data-testid="chart-tip">
      <circle cx={cx} cy={cy} r="6" fill="none" stroke="#1F2F8F" strokeWidth="2" />
      <rect x={left} y={top} width={w} height="20" rx="5" fill="#1A1F2E" />
      <text x={left + w / 2} y={top + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill="#fff">{text}</text>
    </g>
  );
}

export function ProgressChart({ points: all, target = NIPUN_WCPM, average }: { points: ChartPoint[]; target?: number; average?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [months, setMonths] = useState(0);
  const newest = all.length ? +new Date(all[all.length - 1].at) : 0;
  const points = months ? all.filter((p) => +new Date(p.at) >= newest - months * 30.5 * 864e5) : all;
  const long = all.length > 2 && newest - +new Date(all[0].at) > 92 * 864e5;
  if (!points.length) return <p className="text-[16px]">No checks yet.</p>;
  const W = 320, H = 170, L = 30, R = 34, T = 14, B = 34;
  const max = Math.max(target + 10, (average ?? 0) + 10, ...points.map((p) => p.wcpm + 10));
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const date = (at: string) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const show = labelled(points.length);
  const last = points.length - 1;
  // the level word goes on the newest point only; earlier points show the number
  const text = (i: number) => `${Math.round(points[i].wcpm)}${i === last ? ` ${points[i].label}` : ""}`.trim();
  const placed = placeLabels(
    show.map((i) => ({ x: x(i), y: y(points[i].wcpm), text: text(i) })),
    { x: 0, y: y(target), text: `Target ${target}` },
    { left: L, right: W - R, top: T, bottom: H - B, width: W },
  );
  return (
    <div>
      {long ? (
        <div className="no-print flex justify-end gap-1">
          {([[3, "3 months"], [6, "6 months"], [0, "All"]] as const).map(([m, label]) => (
            <button key={m} type="button" aria-pressed={months === m} onClick={() => { setMonths(m); setHover(null); }} className={`rounded-[8px] border border-indigo px-2 text-[13px] font-semibold ${months === m ? "bg-indigo text-chalk" : "text-indigo"}`}>{label}</button>
          ))}
        </div>
      ) : null}
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[480px]" overflow="hidden" role="img" aria-label="Words per minute over time">
      <line x1={L} x2={L} y1={T} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#CBD8EF" />
      <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="#1E7A48" strokeDasharray="5 4" />
      <text x={L + 4} y={y(target) - 3} textAnchor="start" fontSize="10" fill="#1E7A48">Target {target}</text>
      {average ? (
        <>
          <line x1={L} x2={W - R} y1={y(average)} y2={y(average)} stroke="#9a6400" strokeDasharray="2 3" />
          <text x={W - 2} y={y(average) + 3} textAnchor="end" fontSize="8" fill="#9a6400">avg {Math.round(average)}</text>
        </>
      ) : null}
      <text x={L - 4} y={y(0) + 3} textAnchor="end" fontSize="10" fill="#1A1F2E">0</text>
      <polyline fill="none" stroke="#1F2F8F" strokeWidth="2.5" points={points.map((p, i) => `${x(i)},${y(p.wcpm)}`).join(" ")} />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.wcpm)} r={points.length > 8 ? 2.5 : 4} fill="#1F2F8F" />)}
      {show.map((i, k) => (
        <g key={i}>
          <text x={x(i)} y={placed[k].ly} textAnchor={placed[k].anchor} fontSize="10" fontWeight="600" fill="#1A1F2E">{text(i)}</text>
          <text x={x(i)} y={H - 14} textAnchor={k === 0 ? "start" : k === show.length - 1 ? "end" : "middle"} fontSize="10" fill="#1A1F2E">{date(points[i].at)}</text>
        </g>
      ))}
      {points.map((p, i) => (
        // wider invisible target so small dots are easy to hit
        <circle key={i} data-testid="dot" cx={x(i)} cy={y(p.wcpm)} r="9" fill="transparent" tabIndex={0} aria-label={`${date(p.at)}: ${Math.round(p.wcpm)} WCPM ${p.label}`} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
      ))}
      {hover !== null && points[hover] ? <Tip cx={x(hover)} cy={y(points[hover].wcpm)} width={W} text={`${date(points[hover].at)} · ${Math.round(points[hover].wcpm)} WCPM ${points[hover].label}`.trim()} /> : null}
    </svg>
    </div>
  );
}
