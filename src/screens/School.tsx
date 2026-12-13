import { useState } from "react";
import { go } from "../router";
import { ASER_LEVELS, nipunTarget } from "../score/aser";
import { UDISE_RE } from "../score/gov";
import { anomalyFlags, type Prev } from "../score/anomaly";
import { COST, costPerChild, inr } from "../score/cost";
import { hm, timeSaved } from "../score/timesaved";
import { useStore } from "../store";
import { demoSchoolFile, districtCsv, rollup, schoolFile, summarizeClass, validateSummary, type ClassSummary } from "../score/school";
import { importClass } from "../storage";
import { DIAGNOSIS_NAME } from "../types";
import { useT } from "../i18n";
import { BigButton, Top } from "../ui";

const KEY = "padhai-school";
const BAR = ["bg-redpen", "bg-marigold", "bg-rule", "bg-indigo", "bg-leaf"];

function load(): ClassSummary[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.flatMap((c) => validateSummary(c) ?? []) : [];
  } catch {
    return [];
  }
}

export function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function AserBar({ counts }: { counts: number[] }) {
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <div>
      <div className="flex h-5 overflow-hidden rounded-[4px] border border-indigo/30" role="img" aria-label={ASER_LEVELS.map((l, i) => `${l} ${counts[i]}`).join(", ")}>
        {total ? counts.map((n, i) => (n ? <div key={i} className={BAR[i]} style={{ width: `${(n / total) * 100}%` }} /> : null)) : null}
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[14px]">
        {ASER_LEVELS.map((l, i) => (
          <span key={l} className="inline-flex items-center gap-1">
            <span className={`inline-block h-3 w-3 rounded-sm ${BAR[i]}`} />
            {l} {counts[i]}
          </span>
        ))}
      </p>
    </div>
  );
}

type Col = "className" | "teacher" | "children" | "recent" | "medianWcpm" | "pct" | "topDiagnosis" | "lastActivity";
const pctOf = (c: ClassSummary) => (c.assessed ? (c.atNipun / c.assessed) * 100 : 0);
const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString() : "—");

export function School() {
  const { t } = useT();
  const [classes, setClasses] = useState<ClassSummary[]>(load);
  const [msg, setMsg] = useState("");
  const [prev, setPrev] = useState<Record<string, Prev>>({}); // earlier snapshot per class, this session only
  const { db, update } = useStore();
  const ts = timeSaved(db.attempts);
  const udise = db.meta?.udise ?? "";
  const [draft, setDraft] = useState(udise);
  const udiseOk = draft === "" || UDISE_RE.test(draft);
  const saveUdise = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    setDraft(d);
    if (UDISE_RE.test(d)) update((x) => ({ ...x, meta: { school: "", className: "3B", grade: 3, teacher: "", ...x.meta, udise: d } }));
  };
  const [sort, setSort] = useState<{ col: Col; desc: boolean }>({ col: "className", desc: false });

  const set = (next: ClassSummary[]) => {
    setClasses(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      setMsg("Could not save in this browser. The view still works until you close it.");
    }
  };
  // a class file replaces the earlier copy of the same class
  const merge = (add: ClassSummary[]) => {
    const old = { ...prev };
    for (const a of add) {
      const o = classes.find((c) => c.className === a.className && c.teacher === a.teacher);
      if (o?.lastActivity) old[a.className + a.teacher] = { medianWcpm: o.medianWcpm, at: o.lastActivity };
    }
    setPrev(old);
    set([...classes.filter((c) => !add.some((a) => a.className === c.className && a.teacher === c.teacher)), ...add]);
  };

  const open = async (files: FileList | null) => {
    const added: ClassSummary[] = [];
    let bad = 0;
    for (const file of Array.from(files ?? []).slice(0, 40)) {
      const db = file.size < 30_000_000 ? importClass(await file.text()) : null;
      if (db) added.push(summarizeClass(db));
      else bad++;
    }
    if (added.length) merge(added);
    setMsg(bad ? `${bad} file${bad > 1 ? "s" : ""} could not be read as a class file.` : "");
  };

  const total = rollup(classes);
  const school = classes[0]?.school || "School";
  const rows = [...classes].sort((a, b) => {
    const key = (c: ClassSummary) => (sort.col === "pct" ? pctOf(c) : sort.col === "lastActivity" ? +new Date(c.lastActivity || 0) : (c[sort.col] ?? ""));
    const [x, y] = [key(a), key(b)];
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
  });
  const heads: [Col, string][] = [
    ["className", "Class"],
    ["teacher", "Teacher"],
    ["children", "Children"],
    ["recent", "Checked, 30 days"],
    ["medianWcpm", "Median WCPM"],
    ["pct", "% at NIPUN"],
    ["topDiagnosis", "Common need"],
    ["lastActivity", "Last activity"],
  ];
  const attention = classes
    .flatMap((c) => c.attention.map((a) => ({ ...a, className: c.className })))
    .sort((a, b) => a.wcpm - b.wcpm)
    .slice(0, 12);

  return (
    <main data-testid="school">
      <Top title={t("School view: {x}", { x: school })} onBack={() => go("#/")} />
      <div className="grid gap-5 py-4 pl-14 pr-4">
        <p className="text-[16px]">
          Open the class files your teachers saved. Everything stays in this browser; only counts are kept, never audio or words.
        </p>
        <p className="text-[15px] font-semibold" data-testid="time-saved">
          {t("Paper reading tests: {p} this term · Padhai Check: {a} · Saved {s}", { p: hm(ts.paperMin), a: hm(ts.appMin), s: hm(ts.savedMin) })} ({t("estimate")}). {t("Assumes 4 min per child per paper test + 15 min per class round to compile; 1.5 min per child with the app.")}
        </p>
        <p className="text-[15px] font-semibold" data-testid="cost-line">
          {t("Cost per child per year: app {a} · paper {p}", { a: inr(costPerChild(total.children || 1).app), p: inr(costPerChild(1).paper) })} ({t("estimate")}, {COST.rounds} {t("rounds a year")})
        </p>
        <div className="no-print grid gap-2 sm:grid-cols-4">
          <label className="tap flex cursor-pointer items-center justify-center rounded-[10px] bg-indigo px-4 text-[19px] font-semibold text-chalk">
            {t("Open class files")}
            <input type="file" multiple accept=".json,application/json" className="sr-only" data-testid="school-files" onChange={(e) => { void open(e.target.files); e.target.value = ""; }} />
          </label>
          <BigButton tone="paper" onClick={() => merge(demoSchoolFile().classes)} testId="school-demo">
            Load demo school
          </BigButton>
          <BigButton tone="paper" onClick={() => download(`padhai-school-${school.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`, schoolFile(school, classes, udise || undefined), "application/json")}>
            Save the school file
          </BigButton>
          <label className="grid gap-1 text-[15px] sm:col-span-2">
            {t("UDISE+ code (11 digits)")}
            <input
              inputMode="numeric"
              value={draft}
              onChange={(e) => saveUdise(e.target.value)}
              aria-invalid={!udiseOk}
              data-testid="school-udise"
              className={`rounded-[8px] border-2 bg-chalk px-3 py-2 text-[18px] ${udiseOk ? "border-indigo/30" : "border-redpen"}`}
            />
            {udiseOk ? null : <span className="font-semibold text-redpen">{t("Must be exactly 11 digits")}</span>}
          </label>
          <BigButton tone="paper" onClick={() => classes.length && download("padhai-school.csv", districtCsv([{ kind: "padhai-school", version: 1, school, udise: udise || undefined, classes }]), "text/csv")}>
            Download CSV
          </BigButton>
          <BigButton tone="red" onClick={() => set([])}>
            Clear
          </BigButton>
        </div>
        {msg ? <p className="text-[16px] font-semibold text-redpen">{msg}</p> : null}

        {classes.length === 0 ? (
          <p className="text-[20px] font-semibold">{t("No classes yet. Open class files, or load the demo school.")}</p>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-3" data-testid="school-summary">
              <p className="text-[18px]">
                <span className="block text-[34px] font-bold text-indigo">{total.assessed}</span>
                children checked, of {total.children}
              </p>
              <p className="text-[18px]">
                <span className="block text-[34px] font-bold text-leaf">{total.pct}%</span>
                at or above NIPUN ({nipunTarget(classes[0]?.grade)} WCPM)
              </p>
              <div>
                <p className="mb-1 text-[18px] font-semibold">{t("ASER levels")}</p>
                <AserBar counts={total.aser} />
              </div>
            </section>

            <section className="overflow-x-auto">
              <table className="w-full text-left text-[16px]" data-testid="school-table">
                <thead>
                  <tr className="border-b-2 border-indigo">
                    {heads.map(([col, label]) => (
                      <th key={col} className="py-2 pr-3">
                        <button type="button" className="font-bold text-indigo" onClick={() => setSort({ col, desc: sort.col === col ? !sort.desc : false })}>
                          {label}
                          {sort.col === col ? (sort.desc ? " ↓" : " ↑") : ""}
                        </button>
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.className + c.teacher} className="border-b border-indigo/15">
                      <td className="py-2 pr-3 font-semibold">
                        {c.className}
                        {anomalyFlags(c, prev[c.className + c.teacher]).map((f) => (
                          <span key={f} className="ml-2 inline-block rounded-[6px] bg-marigold/25 px-2 text-[13px] font-semibold" title={t("Data-quality check, not an accusation. Real gains happen; please verify the entries.")}>
                            {t("Check this data")}: {f}
                          </span>
                        ))}
                      </td>
                      <td className="pr-3">{c.teacher || "—"}</td>
                      <td className="pr-3">{c.children}</td>
                      <td className="pr-3">{c.recent}</td>
                      <td className="pr-3">{c.assessed ? c.medianWcpm : "—"}</td>
                      <td className="pr-3">{c.assessed ? `${Math.round(pctOf(c))}%` : "—"}</td>
                      <td className="pr-3">{c.topDiagnosis ? DIAGNOSIS_NAME[c.topDiagnosis] : "—"}</td>
                      <td className="pr-3">{day(c.lastActivity)}</td>
                      <td>
                        <button type="button" className="no-print text-[14px] text-redpen underline" onClick={() => set(classes.filter((x) => x !== c))}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section data-testid="school-attention">
              <h2 className="text-[22px] font-bold text-indigo">{t("Children who need attention")}</h2>
              <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                {attention.map((a, i) => (
                  <li key={i} className="flex items-baseline gap-2 border-b border-indigo/15 py-1 text-[17px]">
                    <span className="font-semibold">{a.name}</span>
                    <span className="text-[15px]">Class {a.className}</span>
                    <span className="ml-auto">{a.wcpm} WCPM</span>
                    <span className="text-[15px]">{a.level}{a.diagnosis ? `, ${DIAGNOSIS_NAME[a.diagnosis]}` : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
