import { useEffect, useMemo, useRef, useState } from "react";
import { go } from "../router";
import { LATEST, METRICS, binOf, districtStats, stateStats, type Metric } from "../score/gov";
import { ASER_LEVELS } from "../score/aser";
import { DISTRICTS } from "../score/districtIndex";
import { STATES as SHAPES, project } from "../score/indiaMap";
import { useT } from "../i18n";
import { Top } from "../ui";
import { useStore } from "../store";
import { MetricSwitch, TimeLapse, reducedMotion } from "../map/Controls";
import { CompareBoard, NeedsList, cmpKey, distOf, loadAdopted, saveAdopted, type CmpItem } from "../map/Panels";
import { CENTROIDS, Ring, useSimulated } from "../map/Pulse";

// 4 shades, low to high; bin edges and legend text come from METRICS in gov.ts.
const SHADES = [
  { cls: "bg-redpen text-chalk", fill: "fill-redpen" },
  { cls: "bg-marigold text-ink", fill: "fill-marigold" },
  { cls: "bg-indigo text-chalk", fill: "fill-indigo" },
  { cls: "bg-leaf text-chalk", fill: "fill-leaf" },
];
const known = (v: number) => Number.isFinite(v);
const shade = (m: Metric, v: number) => SHADES[binOf(m, v)];
const binLabels = (m: Metric) => {
  const { bins, unit } = METRICS.find((x) => x.id === m)!;
  const u = unit === "%" ? "%" : "";
  return [`< ${bins[0]}${u}`, `${bins[0]}-${bins[1] - 1}${u}`, `${bins[1]}-${bins[2] - 1}${u}`, `${bins[2]}${u}+`];
};
const ASER_BG = ["bg-redpen", "bg-marigold", "bg-slate/60", "bg-indigo", "bg-leaf"];

const SNAME = new Map(SHAPES.map((s) => [s.code, s.name]));
// Demo block: Yelahanka, Bengaluru North, Karnataka (approx. 13.10 N, 77.59 E).
const PIN = project(77.59, 13.1);

// ---- geometry ----
interface Box { x: number; y: number; w: number; h: number }
const W0 = 1000, H0 = 1110, RATIO = H0 / W0, MIN_W = 25;
const FULL: Box = { x: 0, y: 0, w: W0, h: H0 };
const clampBox = (b: Box): Box => {
  const w = Math.min(W0, Math.max(MIN_W, b.w)), h = w * RATIO;
  const cx = Math.min(W0, Math.max(0, b.x + b.w / 2)), cy = Math.min(H0, Math.max(0, b.y + b.h / 2));
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};
const BB = new Map<string, Box>();
/** Bounding box from an absolute M/L/C/Z path (cached by string). Bezier controls are included. */
function bboxOf(d: string): Box {
  let b = BB.get(d);
  if (!b) {
    const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < n.length; i += 2) {
      x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]);
      y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]);
    }
    b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    BB.set(d, b);
  }
  return b;
}
const MAIN = new Map<string, Box>();
const FOCUS = new Map<string, Box>();
interface Ring { box: Box; a: number; cx: number; cy: number }
function ringsOf(d: string): Ring[] {
  const rings: Ring[] = [];
  for (const part of d.split("Z")) {
    const n = (part.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (n.length < 4) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, a = 0;
    for (let i = 0; i + 1 < n.length; i += 2) {
      x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]);
      y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]);
      if (i + 3 < n.length) a += n[i] * n[i + 3] - n[i + 2] * n[i + 1];
    }
    rings.push({ box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, a: Math.abs(a), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  }
  return rings;
}
/** Box of the largest ring. Used to size a label against the landmass it sits on. */
function mainBox(d: string): Box {
  let b = MAIN.get(d);
  if (!b) {
    const rings = ringsOf(d);
    b = rings.length ? rings.reduce((best, r) => (r.a > best.a ? r : best)).box : bboxOf(d);
    MAIN.set(d, b);
  }
  return b;
}
/** Zoom frame: the main landmass plus nearby or large parts. A far speck does not pull the camera out. */
function focusBox(d: string): Box {
  let b = FOCUS.get(d);
  if (!b) {
    const rings = ringsOf(d);
    if (!rings.length) b = bboxOf(d);
    else {
      const main = rings.reduce((best, r) => (r.a > best.a ? r : best));
      const near = Math.max(main.box.w, main.box.h) * 1.6;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const r of rings) {
        const far = Math.hypot(r.cx - main.cx, r.cy - main.cy) > near;
        if (far && r.a < main.a * 0.15) continue;
        x0 = Math.min(x0, r.box.x); y0 = Math.min(y0, r.box.y);
        x1 = Math.max(x1, r.box.x + r.box.w); y1 = Math.max(y1, r.box.y + r.box.h);
      }
      b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    FOCUS.set(d, b);
  }
  return b;
}
/** District zoom keeps its neighbours in view so the selection never fills the whole frame. */
function fitDistrict(b: Box): Box {
  const w = Math.max(b.w * 3, 70), h = Math.max(b.h * 3, 70 * RATIO);
  return fit({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h });
}

function fit(b: Box): Box {
  const w = Math.max(b.w * 1.3, (b.h * 1.3) / RATIO, MIN_W);
  return clampBox({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - (w * RATIO) / 2, w, h: w * RATIO });
}

// ---- districts (lazy, cached) ----
interface Dist { id: string; name: string; d: string; cx: number; cy: number }
const CACHE = new Map<string, Promise<Dist[]>>();
function loadDistricts(code: string): Promise<Dist[]> {
  let p = CACHE.get(code);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}geo/districts/${code}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Dist[]>) : []))
      .then((l) => { l.forEach((d) => CENTROIDS.set(d.id, [d.cx, d.cy])); return l; })
      .catch(() => []);
    CACHE.set(code, p);
  }
  return p;
}

// ---- search ----
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
interface Opt { key: string; label: string; hay: string; state: string; district?: string }
const OPTS: Opt[] = [
  ...SHAPES.map((s) => ({ key: "s" + s.code, label: s.name, hay: norm(s.name), state: s.code })),
  ...DISTRICTS.map((d) => ({ key: "d" + d.id, label: `${d.name}, ${SNAME.get(d.state) ?? d.state}`, hay: norm(d.name), state: d.state, district: d.id })),
];
const search = (q: string): Opt[] => {
  const n = norm(q.trim());
  if (!n) return [];
  return OPTS.map((o) => [o, o.hay.indexOf(n)] as const)
    .filter(([, i]) => i >= 0)
    .sort((a, b) => a[1] - b[1] || a[0].label.length - b[0].label.length)
    .slice(0, 8)
    .map(([o]) => o);
};

const NICE_KM = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
const reduced = reducedMotion;

export function India() {
  const { t } = useT();
  const [view, setViewS] = useState<Box>(FULL);
  const viewRef = useRef(FULL);
  const raf = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0 });
  const moved = useRef(false);
  const token = useRef(0);

  const [stateCode, setStateCode] = useState<string | null>(null);
  const [distId, setDistId] = useState<string | null>(null);
  const [dists, setDists] = useState<Dist[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const { db } = useStore();
  const [metric, setMetric] = useState<Metric>("nipun");
  const [month, setMonth] = useState(LATEST);
  const [playing, setPlaying] = useState(false);
  const [picks, setPicks] = useState<CmpItem[]>([]);
  const [cq, setCq] = useState("");
  const [cOpen, setCOpen] = useState(false);
  const [cActive, setCActive] = useState(-1);
  const [tab, setTab] = useState<"detail" | "needs">("detail");
  const [adopted, setAdopted] = useState<string[]>(loadAdopted);
  const [pulseOn, setPulseOn] = useState(true);
  const adopt = (id: string) => setAdopted((a) => { const n = a.includes(id) ? a : [...a, id]; saveAdopted(n); return n; });
  const sim = useSimulated(pulseOn && db.demoMode, (name, g, w) => t("Live (simulated): Class {g} check in {name} · {w} WCPM", { g, name, w }));
  const today = new Date().toDateString();
  const realToday = db.attempts.some((a) => new Date(a.at).toDateString() === today);
  const get = METRICS.find((x) => x.id === metric)!.get;

  const setV = (b: Box) => { viewRef.current = b; setViewS(b); };
  const stop = () => cancelAnimationFrame(raf.current);
  function animateTo(to: Box) {
    stop();
    const from = viewRef.current;
    if (reduced()) return setV(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 300), e = 1 - Math.pow(1 - p, 3);
      setV({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e });
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }
  useEffect(() => stop, []);

  /** Zoom by factor around a point given as fractions of the svg box. */
  function zoomAt(factor: number, fx = 0.5, fy = 0.5, animate = false) {
    const v = viewRef.current;
    const px = v.x + fx * v.w, py = v.y + fy * v.h;
    const w = Math.min(W0, Math.max(MIN_W, v.w * factor)), h = w * RATIO;
    const next = clampBox({ x: px - fx * w, y: py - fy * h, w, h });
    if (animate) animateTo(next);
    else { stop(); setV(next); }
  }

  // Wheel needs a non-passive listener to stop page scroll.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const on = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(e.deltaY * 0.0015), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, []);

  function onDown(e: React.PointerEvent<SVGSVGElement>) {
    stop();
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1) { moved.current = false; start.current = { x: e.clientX, y: e.clientY }; }
    else moved.current = true;
  }
  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    const r = e.currentTarget.getBoundingClientRect();
    const cur = { x: e.clientX, y: e.clientY };
    if (ptrs.current.size >= 2) {
      const other = [...ptrs.current.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
      ptrs.current.set(e.pointerId, cur);
      if (d0 > 0 && d1 > 0) zoomAt(d0 / d1, ((cur.x + other.x) / 2 - r.left) / r.width, ((cur.y + other.y) / 2 - r.top) / r.height);
      return;
    }
    ptrs.current.set(e.pointerId, cur);
    if (!moved.current && Math.hypot(cur.x - start.current.x, cur.y - start.current.y) > 5) {
      moved.current = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    if (moved.current) {
      const v = viewRef.current;
      setV(clampBox({ ...v, x: v.x - ((cur.x - prev.x) * v.w) / r.width, y: v.y - ((cur.y - prev.y) * v.h) / r.height }));
    }
  }
  const onUp = (e: React.PointerEvent<SVGSVGElement>) => { ptrs.current.delete(e.pointerId); };

  /** Focus a state (and optionally a district in it). */
  async function focus(code: string | null, district?: string) {
    const my = ++token.current;
    setDistId(null);
    if (!code) {
      setStateCode(null); setDists(null);
      return animateTo(FULL);
    }
    setStateCode(code);
    const shape = SHAPES.find((s) => s.code === code);
    if (shape) animateTo(fit(focusBox(shape.d)));
    const list = await loadDistricts(code);
    if (my !== token.current) return;
    setDists(list);
    const d = district ? list.find((x) => x.id === district) : undefined;
    if (d) { setDistId(d.id); animateTo(fitDistrict(bboxOf(d.d))); }
  }
  const pick = (o: Opt) => { setQ(""); setOpen(false); setActive(-1); void focus(o.state, o.district); };
  const clickable = (fn: () => void) => ({
    tabIndex: 0,
    role: "button" as const,
    onClick: () => { if (!moved.current) fn(); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } },
  });

  const results = useMemo(() => search(q), [q]);
  const cResults = useMemo(() => search(cq), [cq]);
  const addPick = (o: Opt) => {
    const item: CmpItem = o.district ? { kind: "district", id: o.district, state: o.state } : { kind: "state", code: o.state };
    setPicks((list) => (list.some((x) => cmpKey(x) === cmpKey(item)) || list.length >= 8 ? list : [...list, item]));
    setCq("");
    setCOpen(false);
    setCActive(-1);
  };
  const picked = (o: Opt) => picks.some((x) => cmpKey(x) === cmpKey(o.district ? { kind: "district", id: o.district, state: o.state } : { kind: "state", code: o.state }));
  const stats = useMemo(() => new Map((dists ?? []).map((d) => [d.id, districtStats(d.id, stateCode!, month)])), [dists, stateCode, month]);
  const sStats = useMemo(() => new Map(SHAPES.map((s) => [s.code, stateStats(s.code, month)])), [month]);
  const curState = SHAPES.find((s) => s.code === stateCode);
  const curDist = dists?.find((d) => d.id === distId);
  const curStats = curDist ? stats.get(curDist.id) : undefined;
  const stateSt = stateCode ? sStats.get(stateCode) : undefined;
  const aStar = new Set(adopted.map((id) => distOf(id)?.state));

  const k = view.w / W0; // user units per "full-view" unit; multiply sizes by k to keep screen size constant
  const kmPerUnit = 111 / 35.5;
  const kmBar = NICE_KM.find((km) => km / kmPerUnit / k <= 200) ?? 1;
  const barLen = kmBar / kmPerUnit / k;
  const STATE_N = 36, DISTRICT_N = 26;
  /** Largest label that fits the shape, never below a readable floor, so every state and district is named. */
  const fitted = (b: Box, text: string, max: number, min: number) => {
    const fit = Math.min(max, b.w / (Math.max(text.length, 1) * 0.52 * k), b.h / (0.8 * k));
    return Math.max(min, Number.isFinite(fit) ? fit : min);
  };

  return (
    <main data-testid="india">
      <Top title={t("India view")} onBack={() => go("#/")} />
      <div className="grid gap-3 py-4 pl-14 pr-4">
        <p className="text-[16px]">{t(METRICS.find((x) => x.id === metric)!.label)} — {t("by state, ASER 2024 rural government schools")}</p>
        <p className="text-[16px]">{t("Shading is ASER 2024. The demo school does not change the state figure.")}</p>
        <button type="button" className="tap self-start text-[16px] font-semibold text-indigo underline" onClick={() => go("#/adopt")}>Open admin desk</button>
        <MetricSwitch t={t} metric={metric} onChange={setMetric} />
        <TimeLapse t={t} month={month} setMonth={setMonth} playing={playing} setPlaying={setPlaying} />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <input
              type="text"
              role="combobox"
              aria-label={t("Search district or state")}
              aria-expanded={open && results.length > 0}
              aria-controls="india-results"
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 ? `india-opt-${active}` : undefined}
              placeholder={t("Search district or state")}
              value={q}
              className="w-full rounded-[10px] border border-rule bg-paper px-3 py-2 text-[16px] focus:outline-2 focus:outline-indigo"
              onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
              onFocus={() => setOpen(true)}
              onBlur={() => setOpen(false)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setOpen(true);
                  const n = results.length;
                  if (n) setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
                } else if (e.key === "Enter") {
                  const o = results[active >= 0 ? active : 0];
                  if (o) { e.preventDefault(); pick(o); }
                } else if (e.key === "Escape") {
                  if (open) e.stopPropagation();
                  setOpen(false); setActive(-1);
                  if (!open) setQ("");
                }
              }}
            />
            {open && results.length > 0 ? (
              <ul id="india-results" role="listbox" aria-label={t("Search results")} className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-[10px] border border-rule bg-paper shadow-lg">
                {results.map((o, i) => (
                  <li
                    key={o.key}
                    id={`india-opt-${i}`}
                    role="option"
                    aria-selected={i === active}
                    className={`cursor-pointer px-3 py-2 text-[16px] ${i === active ? "bg-indigo text-chalk" : ""}`}
                    onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                    onMouseEnter={() => setActive(i)}
                  >
                    {o.label}
                    {o.district ? null : <span className="ml-2 text-[13px] opacity-70">{t("state")}</span>}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <select
            aria-label={t("State")}
            className="max-w-full rounded-[10px] border border-rule bg-paper px-3 py-2 text-[16px]"
            value={stateCode ?? ""}
            onChange={(e) => void focus(e.target.value || null)}
          >
            <option value="">{t("All India")}</option>
            {[...SHAPES].sort((a, b) => a.name.localeCompare(b.name)).map((s) => (
              <option key={s.code} value={s.code}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="relative">
          <input
            type="text"
            role="combobox"
            aria-label={t("Compare states or districts")}
            aria-expanded={cOpen && cResults.length > 0}
            aria-controls="india-compare-results"
            aria-autocomplete="list"
            aria-activedescendant={cActive >= 0 ? `india-copt-${cActive}` : undefined}
            placeholder={t("Compare states or districts")}
            value={cq}
            className="w-full rounded-[10px] border border-rule bg-paper px-3 py-2 text-[16px] focus:outline-2 focus:outline-indigo"
            onChange={(e) => { setCq(e.target.value); setCOpen(true); setCActive(-1); }}
            onFocus={() => setCOpen(true)}
            onBlur={() => setCOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setCOpen(true);
                const n = cResults.length;
                if (n) setCActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
              } else if (e.key === "Enter") {
                const o = cResults[cActive >= 0 ? cActive : 0];
                if (o) { e.preventDefault(); addPick(o); }
              } else if (e.key === "Escape") {
                if (cOpen) e.stopPropagation();
                setCOpen(false);
                setCActive(-1);
              }
            }}
          />
          {cOpen && cResults.length > 0 ? (
            <ul id="india-compare-results" role="listbox" aria-label={t("Search results")} className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-[10px] border border-rule bg-paper shadow-lg">
              {cResults.map((o, i) => (
                <li
                  key={o.key}
                  id={`india-copt-${i}`}
                  role="option"
                  aria-selected={i === cActive}
                  className={`cursor-pointer px-3 py-2 text-[16px] ${i === cActive ? "bg-indigo text-chalk" : ""} ${picked(o) ? "opacity-50" : ""}`}
                  onMouseDown={(e) => { e.preventDefault(); addPick(o); }}
                  onMouseEnter={() => setCActive(i)}
                >
                  {o.label}
                  {o.district ? null : <span className="ml-2 text-[13px] opacity-70">{t("state")}</span>}
                </li>
              ))}
            </ul>
          ) : null}
          {picks.length ? (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label={t("Compare")}>
              {picks.map((item) => {
                const label = item.kind === "state"
                  ? (SNAME.get(item.code) ?? item.code)
                  : `${distOf(item.id)?.name ?? item.id}, ${SNAME.get(item.state) ?? item.state}`;
                return (
                  <li key={cmpKey(item)}>
                    <button
                      type="button"
                      className="rounded-full border border-ink bg-chalk px-3 py-1 text-[14px] focus-visible:outline-2 focus-visible:outline-indigo"
                      aria-label={`${t("Remove")} ${label}`}
                      onClick={() => setPicks((list) => list.filter((x) => cmpKey(x) !== cmpKey(item)))}
                    >
                      {label} ×
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {picks.length === 1 ? <p className="mt-1 text-[14px]">{t("Add another state or district")}</p> : null}
          {picks.length >= 2 ? <div className="mt-2"><CompareBoard t={t} items={picks} metric={metric} month={month} onClear={() => setPicks([])} /></div> : null}
        </div>

        <nav aria-label={t("Breadcrumb")} className="flex flex-wrap items-center gap-1 text-[16px]">
          <button type="button" className="text-indigo underline" onClick={() => void focus(null)} disabled={!stateCode}>{t("India")}</button>
          {curState ? (
            <>
              <span aria-hidden="true">›</span>
              <button type="button" className="text-indigo underline disabled:text-ink disabled:no-underline" disabled={!curDist} onClick={() => void focus(curState.code)}>{curState.name}</button>
            </>
          ) : null}
          {curDist ? (
            <>
              <span aria-hidden="true">›</span>
              <span aria-current="page" className="font-bold">{curDist.name}</span>
            </>
          ) : null}
        </nav>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="relative overflow-hidden rounded-lg border border-rule bg-gradient-to-b from-[#dbeafe] to-[#bfdbfe]">
            <svg
              ref={svgRef}
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              className="block w-full max-h-[calc(100vh-230px)] min-h-[300px] select-none"
              style={{ touchAction: "none", cursor: "grab" }}
              data-testid="india-grid"
              role="group"
              aria-label={t("India view")}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <defs>
                <pattern id="india-wave" width="40" height="20" patternUnits="userSpaceOnUse">
                  <path d="M0 10 Q10 3 20 10 T40 10" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.2" />
                </pattern>
                <filter id="india-shadow" x="-5%" y="-5%" width="110%" height="110%">
                  <feDropShadow dx="3" dy="5" stdDeviation="4" floodColor="#1F2F8F" floodOpacity="0.3" />
                </filter>
              </defs>
              <rect x={-2000} y={-2000} width={5000} height={5000} fill="url(#india-wave)" pointerEvents="none" />

              <g filter="url(#india-shadow)" shapeRendering="geometricPrecision">
                {SHAPES.map((s) => {
                  if (dists && s.code === stateCode) return null;
                  const st = sStats.get(s.code);
                  const pct = st ? get(st) : undefined;
                  const isSel = s.code === stateCode;
                  return (
                    <path
                      key={s.code}
                      d={s.d}
                      fillRule="evenodd"
                      {...clickable(() => void focus(s.code))}
                      aria-label={`${s.name} ${pct === undefined || !known(pct) ? "no data" : pct + METRICS.find((x) => x.id === metric)!.unit}`}
                      aria-pressed={isSel}
                      vectorEffect="non-scaling-stroke"
                      opacity={stateCode && !isSel ? 0.35 : 1}
                      className={`cursor-pointer stroke-white [stroke-width:1px] outline-none hover:stroke-ink focus-visible:stroke-ink focus-visible:[stroke-width:3px] ${pct === undefined || !known(pct) ? "fill-slate/30" : shade(metric, pct).fill}`}
                      strokeLinejoin="round"
                    />
                  );
                })}
              </g>

              {dists ? (
                <g shapeRendering="geometricPrecision">
                  {/* selected district drawn last so its outline sits on top; others fade so it stands out */}
                  {[...dists].sort((a, b) => Number(a.id === distId) - Number(b.id === distId)).map((d) => {
                    const st = stats.get(d.id)!;
                    const on = d.id === distId;
                    return (
                      <path
                        key={d.id}
                        d={d.d}
                        fillRule="evenodd"
                        {...clickable(() => { setDistId(d.id); animateTo(fitDistrict(focusBox(d.d))); })}
                        aria-label={`${d.name}, ${curState?.name}: ${known(get(st)) ? get(st) : t("Not in ASER 2024")} ${t(METRICS.find((x) => x.id === metric)!.label)}`}
                        aria-pressed={on}
                        vectorEffect="non-scaling-stroke"
                        opacity={distId && !on ? 0.45 : 1}
                        style={on ? { filter: "drop-shadow(0 0 6px rgba(26,31,46,.55))" } : undefined}
                        className={`cursor-pointer outline-none hover:stroke-ink focus-visible:stroke-ink focus-visible:[stroke-width:3px] ${known(get(st)) ? shade(metric, get(st)).fill : "fill-slate/30"} ${on ? "stroke-ink [stroke-width:3.5px]" : "stroke-white [stroke-width:0.6px]"}`}
                        strokeLinejoin="round"
                      />
                    );
                  })}
                </g>
              ) : null}

              <g className="pointer-events-none" fontWeight="bold" textAnchor="middle" dominantBaseline="middle" stroke="#fff" strokeWidth={2.5 * k} strokeLinejoin="round" paintOrder="stroke">
                {!stateCode
                  ? SHAPES.filter((s) => sStats.has(s.code)).map((s) => {
                      const label = `${get(sStats.get(s.code)!)}${METRICS.find((x) => x.id === metric)!.unit === "%" ? "%" : ""}`;
                      const n = fitted(mainBox(s.d), label, STATE_N, 13);
                      return <text key={s.code} x={s.cx} y={s.cy} fontSize={n * k} className="fill-ink">{label}</text>;
                    })
                  : (dists ?? []).map((d) => {
                      const n = fitted(mainBox(d.d), d.name, DISTRICT_N, 12);
                      return <text key={d.id} x={d.cx} y={d.cy} fontSize={n * k} className="fill-ink">{d.name}</text>;
                    })}
              </g>

              <g className="pointer-events-none" aria-hidden="true">
                {adopted.length ? (dists ?? []).filter((d) => adopted.includes(d.id)).map((d) => (
                  <text key={d.id} x={d.cx} y={d.cy} fontSize={20 * k} textAnchor="middle" className="fill-marigold" stroke="#1A1F2E" strokeWidth={k} paintOrder="stroke">★</text>
                )) : null}
                {!stateCode ? SHAPES.filter((s) => aStar.has(s.code)).map((s) => (
                  <text key={"a" + s.code} x={s.cx} y={s.cy - 28 * k} fontSize={22 * k} textAnchor="middle" className="fill-marigold" stroke="#1A1F2E" strokeWidth={k} paintOrder="stroke">★</text>
                )) : null}
                {pulseOn && !reduced() && realToday ? <Ring x={PIN[0]} y={PIN[1]} k={k} /> : null}
                {sim.pings.map((p) => <Ring key={p.k} x={p.x} y={p.y} k={k} once />)}
              </g>

              <g className="pointer-events-none">
                <circle cx={PIN[0]} cy={PIN[1]} r={6 * k} className="fill-chalk stroke-ink" strokeWidth={2 * k} />
                <text x={PIN[0] + 10 * k} y={PIN[1] + 24 * k} fontSize={15 * k} fontWeight="bold" className="fill-ink" stroke="#fff" strokeWidth={3 * k} paintOrder="stroke">
                  Yelahanka
                </text>
              </g>

              {/* HUD: fixed to the screen, drawn in 1000x1110 space scaled by k */}
              <g className="pointer-events-none" transform={`translate(${view.x} ${view.y}) scale(${k})`}>
                <rect x={560} y={20} width={400} height={84} rx={6} fill="#fff" fillOpacity={0.88} stroke="#1A1F2E" strokeWidth={2} />
                <rect x={566} y={26} width={388} height={72} rx={4} fill="none" stroke="#1F2F8F" strokeWidth={1} />
                <text x={576} y={60} fontSize={32} fontWeight="bold" fill="#1F2F8F">{t("Reading fluency in India")}</text>
                <text x={576} y={86} fontSize={22} fill="#1A1F2E">{t(METRICS.find((x) => x.id === metric)!.label)} ({t("ASER 2024")})</text>
                <g transform="translate(910 190)">
                  <circle r={44} fill="#fff" fillOpacity={0.85} stroke="#1A1F2E" strokeWidth={2} />
                  <polygon points="0,-36 11,12 0,3 -11,12" fill="#1A1F2E" />
                  <polygon points="0,36 11,-12 0,-3 -11,-12" fill="#fff" stroke="#1A1F2E" strokeWidth={1.5} />
                  <text y={-52} textAnchor="middle" fontSize={28} fontWeight="bold" fill="#1A1F2E">N</text>
                </g>
                <g transform={`translate(30 ${H0 - 40})`}>
                  <rect x={-8} y={-38} width={barLen + 16 + 90} height={56} rx={4} fill="#fff" fillOpacity={0.75} />
                  <path d={`M0 -8V8M${barLen} -8V8M0 0H${barLen}`} stroke="#1A1F2E" strokeWidth={3} fill="none" />
                  <text x={0} y={-16} fontSize={24} fill="#1A1F2E">≈ {kmBar} km</text>
                </g>
              </g>
            </svg>

            <div className="absolute bottom-2 right-2 flex flex-col gap-1">
              {[
                { l: t("Zoom in"), c: "+", f: () => zoomAt(1 / 1.6, 0.5, 0.5, true) },
                { l: t("Zoom out"), c: "−", f: () => zoomAt(1.6, 0.5, 0.5, true) },
                { l: t("Reset view"), c: "⟲", f: () => void focus(null) },
              ].map((b) => (
                <button key={b.l} type="button" aria-label={b.l} title={b.l} onClick={b.f} className="h-10 w-10 rounded-[10px] border border-ink bg-paper text-[22px] font-bold leading-none text-ink focus-visible:outline-2 focus-visible:outline-indigo">
                  {b.c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            <ul className="flex flex-wrap gap-3 text-[14px]" aria-label={t("Legend")}>
              {SHADES.map((s, i) => (
                <li key={i} className="inline-flex items-center gap-1">
                  <span className={`inline-block h-4 w-4 rounded-sm ${s.cls}`} />
                  {binLabels(metric)[i]}
                </li>
              ))}
              <li className="inline-flex items-center gap-1">
                <span className="inline-block h-4 w-4 rounded-sm bg-slate/30" />
                no data
              </li>
              <li>({t("ASER 2024")})</li>
            </ul>

            <div role="group" aria-label={t("Panel")} className="flex gap-1">
              {([["detail", "Details"], ["needs", "Needs help most"]] as const).map(([id, l]) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`rounded-[10px] border border-ink px-3 py-1 text-[14px] focus-visible:outline-2 focus-visible:outline-indigo ${tab === id ? "bg-indigo text-chalk" : "bg-paper text-ink"}`}>{t(l)}</button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[14px]">
              <button type="button" aria-pressed={pulseOn} onClick={() => setPulseOn((v) => !v)} className="rounded-[10px] border border-ink bg-paper px-3 py-1 focus-visible:outline-2 focus-visible:outline-indigo">
                {pulseOn ? t("Live pulse on") : t("Live pulse off")}
              </button>
              <span aria-live="off" data-testid="india-ticker">{pulseOn && sim.line ? sim.line : ""}</span>
            </div>

            {tab === "needs" ? (
              <NeedsList t={t} metric={metric} month={month} state={stateCode} adopted={adopted} onAdopt={adopt} onZoom={(st, id) => { setTab("detail"); void focus(st, id); }} />
            ) : null}

            {tab !== "detail" ? null : curDist && curStats ? (
              <section data-testid="india-district" aria-live="polite" className="rounded-lg border border-rule bg-paper p-3">
                <h2 className="text-[22px] font-bold text-indigo">{curDist.name}</h2>
                <p className="text-[14px]">{curState?.name}</p>
                <p className="mt-1 text-[48px] font-bold leading-none">{known(get(curStats)) ? `${get(curStats)}%` : t("Not in ASER 2024")}</p>
                <p className="text-[14px]">{t(METRICS.find((x) => x.id === metric)!.label)} ({t("ASER 2024 rural government schools")})</p>
                {curDist.name === "Bengaluru Urban" && metric === "nipun" ? <p className="text-[14px]">{t("This district's NIPUN figure is the loaded demo schools.")}</p> : null}
                <dl className="mt-2 grid grid-cols-3 gap-2 text-[14px]">
                  {curStats.schools > 0 ? <div><dt>{t("Schools")}</dt><dd className="text-[18px] font-bold">{curStats.schools.toLocaleString()}</dd></div> : null}
                  {curStats.childrenChecked > 0 ? <div><dt>{t("Children checked")}</dt><dd className="text-[18px] font-bold">{curStats.childrenChecked.toLocaleString()}</dd></div> : null}
                  <div><dt>{t("Std III subtraction %")}</dt><dd className="text-[18px] font-bold">{known(curStats.avgWcpm) ? `${curStats.avgWcpm}%` : "—"}</dd></div>
                </dl>
                {known(curStats.pctAtNipun) ? (
                  <>
                    <p className="mt-2 text-[14px] font-bold">ASER</p>
                    <div className="flex h-5 overflow-hidden rounded-sm" role="img" aria-label={`ASER: ${ASER_LEVELS.map((l, i) => `${l} ${curStats.aser[i]}%`).join(", ")}`}>
                      {curStats.aser.map((v, i) => <div key={i} className={ASER_BG[i]} style={{ width: `${v}%` }} />)}
                    </div>
                    <ul className="mt-1 grid grid-cols-2 gap-x-2 text-[13px]">
                      {ASER_LEVELS.map((l, i) => (
                        <li key={l} className="inline-flex items-center gap-1">
                          <span className={`inline-block h-3 w-3 rounded-sm ${ASER_BG[i]}`} />
                          {l} {curStats.aser[i]}%
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-3 text-[16px]">
                  <button type="button" className="text-indigo underline" onClick={() => addPick({ key: "d" + curDist.id, label: curDist.name, hay: "", state: stateCode!, district: curDist.id })}>
                    {picks.some((x) => x.kind === "district" && x.id === curDist.id && x.state === stateCode) ? t("Pinned for compare") : t("Compare")}
                  </button>
                </div>
                {curDist.name === "Bengaluru Urban" ? (
                  <button type="button" className="mt-2 text-[18px] text-indigo underline" onClick={() => go("#/district")}>
                    {t("Open demo district (Bengaluru North)")}
                  </button>
                ) : null}
              </section>
            ) : curState ? (
              <section data-testid="india-state" aria-live="polite" className="rounded-lg border border-rule bg-paper p-3">
                <h2 className="text-[22px] font-bold text-indigo">{curState.name}</h2>
                <p className="text-[16px]">{stateSt && known(get(stateSt)) ? `${get(stateSt)}% (${t("ASER 2024")})` : t("Not in ASER 2024")}</p>
                {dists ? <p className="text-[14px]">{dists.length} {t("districts")} — {t("tap one for details")}</p> : null}
                {curState.code === "KA" ? (
                  <ul className="mt-1">
                    <li>
                      <button type="button" className="text-[18px] text-indigo underline" onClick={() => go("#/district")}>
                        Bengaluru North (demo district)
                      </button>
                    </li>
                  </ul>
                ) : (
                  <p className="text-[16px]">{t("No demo districts for this state.")}</p>
                )}
              </section>
            ) : (
              <p className="text-[14px]">{t("Scroll or pinch to zoom, drag to pan. Pick a state to see its districts.")}</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
