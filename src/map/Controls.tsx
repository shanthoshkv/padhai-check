import { useEffect } from "react";
import { LATEST, METRICS, MONTHS, type Metric } from "../score/gov";
import type { T } from "../i18n";

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MetricSwitch({ t, metric, onChange }: { t: T; metric: Metric; onChange: (m: Metric) => void }) {
  return (
    <div role="group" aria-label={t("Metric")} className="flex flex-wrap gap-1">
      {METRICS.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={metric === m.id}
          onClick={() => onChange(m.id)}
          className={`rounded-[10px] border border-ink px-3 py-1 text-[14px] focus-visible:outline-2 focus-visible:outline-indigo ${metric === m.id ? "bg-indigo text-chalk" : "bg-paper text-ink"}`}
        >
          {t(m.label)}
        </button>
      ))}
    </div>
  );
}

export function TimeLapse({ t, month, setMonth, playing, setPlaying }: { t: T; month: number; setMonth: (m: number) => void; playing: boolean; setPlaying: (p: boolean) => void }) {
  const calm = reducedMotion();
  useEffect(() => {
    if (!playing) return;
    if (month >= LATEST) return setPlaying(false);
    const id = setTimeout(() => setMonth(month + 1), 700);
    return () => clearTimeout(id);
  }, [playing, month, setMonth, setPlaying]);
  return (
    <div className="flex flex-wrap items-center gap-2 text-[14px]">
      <button
        type="button"
        disabled={calm}
        title={calm ? t("Animation off (reduced motion)") : undefined}
        aria-label={playing ? t("Pause") : t("Play")}
        onClick={() => { if (!playing && month >= LATEST) setMonth(0); setPlaying(!playing); }}
        className="h-9 w-9 rounded-[10px] border border-ink bg-paper text-[16px] focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <label className="flex min-w-[180px] flex-1 items-center gap-2">
        <span className="sr-only">{t("Month")}</span>
        <input
          type="range"
          min={0}
          max={LATEST}
          step={1}
          value={month}
          aria-valuetext={MONTHS[month]}
          onChange={(e) => { setPlaying(false); setMonth(Number(e.target.value)); }}
          className="flex-1 accent-indigo"
        />
        <span className="w-9 font-bold">{MONTHS[month]}</span>
      </label>
      <span>{t("Academic year 2025-26 (illustrative)")}</span>
    </div>
  );
}
