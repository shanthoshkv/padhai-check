import { useState } from "react";
import { go, queryOf } from "../router";
import { classCsv, demoDistrict, parseSchoolFile, rollup, type SchoolFile } from "../score/school";
import { NAS_COMPARE, SAMPLE_UDISE, reporting, vskExport } from "../score/gov";
import { ASER_LEVELS, nipunTarget } from "../score/aser";
import { SYNTH_LABEL } from "../synth";
import { SchoolDrill } from "./Drill";
import { schoolFlags } from "../score/anomaly";
import { COST, costPerChild, inr } from "../score/cost";
import { useT } from "../i18n";
import { BigButton, Top } from "../ui";
import { AserBar, download } from "./School";

export function District() {
  const { t } = useT();
  const [schools, setSchools] = useState<SchoolFile[]>(() => (queryOf(location.hash).get("demo") === "1" ? demoDistrict() : []));
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState<{ school: string; cls: string } | null>(null);

  // a school file replaces the earlier copy of the same school
  const merge = (add: SchoolFile[]) => setSchools((cur) => [...cur.filter((s) => !add.some((a) => a.school === s.school)), ...add]);

  const open = async (files: FileList | null) => {
    const added: SchoolFile[] = [];
    let bad = 0;
    for (const file of Array.from(files ?? []).slice(0, 200)) {
      const parsed = file.size < 5_000_000 ? parseSchoolFile(await file.text()) : null;
      if (parsed) added.push(parsed);
      else bad++;
    }
    if (added.length) merge(added);
    setMsg(bad ? `${bad} file${bad > 1 ? "s" : ""} could not be read as a school file.` : "");
  };

  const ranked = schools.map((s) => ({ s, r: rollup(s.classes) })).sort((a, b) => b.r.pct - a.r.pct);
  const all = rollup(schools.flatMap((s) => s.classes));
  const cost = costPerChild(all.children / Math.max(1, schools.length));

  return (
    <main data-testid="district">
      <Top title={t("District view")} onBack={() => go("#/")} />
      <div className="grid gap-5 py-4 pl-14 pr-4">
        <p className="text-[16px]">Open the school files head teachers saved. Schools are ranked by children at or above NIPUN (Grade 3: {nipunTarget(3)} WCPM).</p>
        <div className="no-print grid gap-2 sm:grid-cols-5">
          <label className="tap flex cursor-pointer items-center justify-center rounded-[10px] bg-indigo px-4 text-[19px] font-semibold text-chalk">
            {t("Open school files")}
            <input type="file" multiple accept=".json,application/json" className="sr-only" data-testid="district-files" onChange={(e) => { void open(e.target.files); e.target.value = ""; }} />
          </label>
          <BigButton tone="paper" onClick={() => merge(demoDistrict())} testId="district-demo">
            Load demo district
          </BigButton>
          <BigButton tone="paper" onClick={() => schools.length && download("padhai-district-classes.csv", classCsv(ranked.map((x) => x.s)), "text/csv")}>
            Download CSV
          </BigButton>
          <BigButton tone="paper" onClick={() => schools.length && window.print()} testId="district-print">
            {t("Print district report")}
          </BigButton>
          <BigButton tone="red" onClick={() => { if (window.confirm("Clear every loaded school?")) { setSchools([]); setSel(null); } }}>
            Clear
          </BigButton>
        </div>
        {msg ? <p className="text-[16px] font-semibold text-redpen">{msg}</p> : null}

        {schools.length === 0 ? (
          <p className="text-[20px] font-semibold">{t("No schools yet. Open school files, or load the demo district.")}</p>
        ) : (
          <>
            <p className="text-[18px]" data-testid="district-summary">
              <span className="text-[34px] font-bold text-indigo">{all.children}</span> children in {schools.length} schools.{" "}
              <span className="text-[34px] font-bold text-leaf">{all.pct}%</span> at or above NIPUN.
            </p>
            <p className="text-[17px]" data-testid="district-reporting">
              <b>{reporting(schools)}</b> of {SAMPLE_UDISE.length} schools in block have sent readings{" "}
              <span className="text-[14px]">({t("Sample UDISE+ list (demo)")})</span>
            </p>
            <section className="rounded-[10px] border border-indigo/20 p-3" data-testid="district-nas">
              <h2 className="text-[20px] font-bold text-indigo">{t("Your district vs state vs India")}</h2>
              <p className="text-[14px]">{t("ASER 2024: Grade 3 in rural government schools who can read a Grade 2 text")}</p>
              <dl className="mt-1 flex gap-6 text-[18px]">
                {([["Your district", all.pct], ["State", NAS_COMPARE.state], ["India", NAS_COMPARE.india]] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[14px]">{t(k)}</dt>
                    <dd className="text-[28px] font-bold text-leaf">{v}%</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[13px]">{t("Your district = loaded schools at NIPUN. Karnataka and India = ASER 2024 Grade 3 reading.")}</p>
            </section>
            <section className="rounded-[10px] border border-indigo/20 p-3" data-testid="district-cost">
              <h2 className="text-[20px] font-bold text-indigo">{t("Cost per child per year")}</h2>
              <dl className="mt-1 flex flex-wrap gap-6 text-[18px]">
                {([["Padhai Check app", cost.app], ["Paper reading test", cost.paper], ["External survey", cost.survey]] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[14px]">{t(k)}</dt>
                    <dd className="text-[28px] font-bold text-leaf">{inr(v)}</dd>
                  </div>
                ))}
              </dl>
              <details className="text-[14px]">
                <summary className="cursor-pointer font-semibold">{t("Assumptions")}</summary>
                <ul className="list-disc pl-5">
                  <li>{t("App: one shared phone per school ({p}, {y} years) split over {n} children; no data cost (offline, Bhashini free); {m} min teacher time per check.", { p: inr(COST.phone), y: COST.phoneYears, n: Math.round(all.children / schools.length), m: COST.appMin })}</li>
                  <li>{t("Paper: printing {p} per child per round; {m} min teacher time per check.", { p: inr(COST.printPerRound), m: COST.paperMin })}</li>
                  <li>{t("Teacher time valued at {r} per hour; {n} rounds per child per year; external survey about {s} per child.", { r: inr(COST.teacherPerHour), n: COST.rounds, s: inr(COST.survey) })}</li>
                  <li>{t("These are planning assumptions, not measured costs.")}</li>
                </ul>
              </details>
            </section>
            <div className="no-print">
              <BigButton tone="paper" onClick={() => download("padhai-vsk-export.json", JSON.stringify(vskExport(ranked.map((x) => x.s)), null, 2), "application/json")}>
                {t("VSK export (mock format)")}
              </BigButton>
            </div>
            <section className="rounded-[10px] border-[1.5px] border-redpen p-3" data-testid="district-visit">
              <h2 className="text-[20px] font-bold text-redpen">Visit these first</h2>
              <ol className="list-decimal pl-6 text-[17px]">
                {ranked.slice(-3).reverse().map(({ s, r }) => (
                  <li key={s.school}>
                    <b>{s.school}</b>: {r.pct}% at NIPUN, {r.children - r.assessed} children not checked
                  </li>
                ))}
              </ol>
            </section>
            <ol className="grid gap-3" data-testid="district-list">
              {ranked.map(({ s, r }, i) => (
                <li key={s.school} className="grid items-center gap-2 border-b border-indigo/15 pb-3 sm:grid-cols-[2rem_1.2fr_5rem_1.6fr_auto]">
                  <span className="text-[22px] font-bold text-indigo">{i + 1}</span>
                  <span className="text-[19px] font-semibold">
                    <button type="button" className="text-left underline decoration-dotted" onClick={() => setSel(sel?.school === s.school ? null : { school: s.school, cls: "" })} aria-expanded={sel?.school === s.school} data-testid="district-school">
                      {s.school}
                    </button>
                    {schoolFlags(s.classes).map((f) => (
                      <span key={f} className="ml-2 inline-block rounded-[6px] bg-marigold/25 px-2 align-middle text-[13px] font-semibold" title={t("Data-quality check, not an accusation. Real gains happen; please verify the entries.")}>
                        {t("Check this data")}: {f}
                      </span>
                    ))}
                    <span className="block text-[14px] font-normal">{s.classes.length} classes, {r.children} children, {r.assessed} checked</span>
                  </span>
                  <span className="text-[26px] font-bold text-leaf">{r.pct}%</span>
                  <AserBar counts={r.aser} />
                  <button type="button" className="no-print text-[14px] text-redpen underline" onClick={() => { if (window.confirm(`Remove ${s.school}?`)) setSchools(schools.filter((x) => x !== s)); }}>
                    Remove
                  </button>
                  {sel?.school === s.school ? <div className="sm:col-span-5"><SchoolDrill s={s} cls={sel.cls} onClass={(cls) => setSel({ school: s.school, cls })} /></div> : null}
                </li>
              ))}
            </ol>
            <Report schools={ranked.map((x) => x.s)} all={all} />
          </>
        )}
      </div>
    </main>
  );
}

/** Print-only district report (hidden on screen). */
function Report({ schools, all }: { schools: SchoolFile[]; all: ReturnType<typeof rollup> }) {
  const { t } = useT();
  const demo = schools.some((s) => SAMPLE_UDISE.includes(s.udise ?? ""));
  const flags = schools.flatMap((s) => schoolFlags(s.classes).map((f) => `${s.school}, ${f}`));
  return (
    <div id="district-report" data-testid="district-report">
      <style>{`@media screen{#district-report{display:none}}@media print{body *{visibility:hidden}#district-report,#district-report *{visibility:visible}#district-report{position:absolute;left:0;top:0;width:100%;color:#000;font-size:12pt}#district-report table{width:100%;border-collapse:collapse}#district-report th,#district-report td{border:1px solid #000;padding:2px 6px;text-align:left}}`}</style>
      <h1 className="text-[22px] font-bold">{t("Padhai Check: district report")}</h1>
      <p>{new Date().toLocaleDateString()} · {schools.length} {t("schools")}, {all.children} {t("children")}, {all.assessed} {t("assessed")} · {all.pct}% {t("at NIPUN target")}</p>
      <table>
        <thead>
          <tr><th>UDISE+</th><th>{t("School")}</th><th>{t("Classes")}</th><th>{t("Assessed")}</th><th>% NIPUN</th>{ASER_LEVELS.map((l) => <th key={l}>{l}</th>)}</tr>
        </thead>
        <tbody>
          {schools.map((s) => {
            const r = rollup(s.classes);
            return (
              <tr key={s.school}>
                <td>{s.udise ?? ""}</td><td>{s.school}</td><td>{s.classes.length}</td><td>{r.assessed}</td><td>{r.pct}%</td>
                {r.aser.map((n, i) => <td key={i}>{n}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
      <h2 className="mt-3 text-[16px] font-bold">{t("Flagged items")}</h2>
      <p>{t("Flags are prompts to double-check, not accusations.")}</p>
      <ul className="list-disc pl-5">{flags.length ? flags.map((f) => <li key={f}>{f}</li>) : <li>{t("None")}</li>}</ul>
      {demo ? <p className="mt-3 font-semibold">{SYNTH_LABEL}</p> : null}
    </div>
  );
}
