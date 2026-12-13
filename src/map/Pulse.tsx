import { useEffect, useRef, useState } from "react";
import { DISTRICTS } from "../score/districtIndex";
import { STATES as SHAPES } from "../score/indiaMap";
import { reducedMotion } from "./Controls";

export interface Ping { k: number; x: number; y: number }

/** Centroids of districts whose geometry has been loaded (filled by India.tsx). */
export const CENTROIDS = new Map<string, [number, number]>();

/** Simulated pings every ~1.5s at random districts. Returns the live rings and the ticker text. */
export function useSimulated(on: boolean, fmt: (name: string, grade: number, wcpm: number) => string) {
  const [pings, setPings] = useState<Ping[]>([]);
  const [line, setLine] = useState("");
  const seq = useRef(0);
  const f = useRef(fmt);
  f.current = fmt;
  useEffect(() => {
    if (!on) { setPings([]); setLine(""); return; }
    const calm = reducedMotion();
    const id = setInterval(() => {
      const d = DISTRICTS[Math.floor(Math.random() * DISTRICTS.length)];
      const st = SHAPES.find((s) => s.code === d.state);
      const [x, y] = CENTROIDS.get(d.id) ?? [st?.cx ?? 0, st?.cy ?? 0];
      const k = ++seq.current;
      setLine(f.current(d.name, 3 + (k % 3), 30 + Math.floor(Math.random() * 40)));
      if (calm) return;
      setPings((p) => [...p.slice(-5), { k, x, y }]);
      setTimeout(() => setPings((p) => p.filter((q) => q.k !== k)), 2000);
    }, 1500);
    return () => clearInterval(id);
  }, [on]);
  return { pings, line };
}

export function Ring({ x, y, k, once }: { x: number; y: number; k: number; once?: boolean }) {
  const n = once ? "1" : "indefinite";
  return (
    <circle cx={x} cy={y} r={0} fill="none" className="stroke-redpen" strokeWidth={2 * k} pointerEvents="none">
      <animate attributeName="r" from={0} to={40 * k} dur="1.8s" repeatCount={n} />
      <animate attributeName="opacity" from={0.9} to={0} dur="1.8s" repeatCount={n} />
    </circle>
  );
}
