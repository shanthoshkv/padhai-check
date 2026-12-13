import { useState } from "react";
import { go } from "../router";
import { demoDistrict, districtCsv, parseSchoolFile, rollup, type SchoolFile } from "../score/school";
import { NAS_COMPARE, SAMPLE_UDISE, reporting, vskExport } from "../score/gov";
import { nipunTarget } from "../score/aser";
import { schoolFlags } from "../score/anomaly";
import { COST, costPerChild, inr } from "../score/cost";
import { useT } from "../i18n";
import { BigButton, Top } from "../ui";
import { AserBar, download } from "./School";

export function District() {
  const { t } = useT();
  const [schools, setSchools] = useState<SchoolFile[]>([]);
  const [msg, setMsg] = useState("");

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
        <div className="no-print grid gap-2 sm:grid-cols-4">
          <label className="tap flex cursor-pointer items-center justify-center rounded-[10px] bg-indigo px-4 text-[19px] font-semibold text-chalk">
            {t("Open school files")}
            <input type="file" multiple accept=".json,application/json" className="sr-only" data-testid="district-files" onChange={(e) => { void open(e.target.files); e.target.value = ""; }} />
          </label>
          <BigButton tone="paper" onClick={() => merge(demoDistrict())} testId="district-demo">
            Load demo district
          </BigButton>
          <BigButton tone="paper" onClick={() => schools.length && download("padhai-district.csv", districtCsv(ranked.map((x) => x.s)), "text/csv")}>
            Download CSV
          </BigButton>
          <BigButton tone="red" onClick={() => setSchools([])}>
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
              <p className="text-[14px]">{t("Illustrative figures — replace with published NAS/PARAKH data")}</p>
              <dl className="mt-1 flex gap-6 text-[18px]">
                {([["Your district", all.pct], ["State", NAS_COMPARE.state], ["India", NAS_COMPARE.india]] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[14px]">{t(k)}</dt>
                    <dd className="text-[28px] font-bold text-leaf">{v}%</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[13px]">{t("Your district = loaded schools at NIPUN. State and India = illustrative % at grade level.")}</p>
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
            <ol className="grid gap-3" data-testid="district-list">
              {ranked.map(({ s, r }, i) => (
                <li key={s.school} className="grid items-center gap-2 border-b border-indigo/15 pb-3 sm:grid-cols-[2rem_1.2fr_5rem_1.6fr_auto]">
                  <span className="text-[22px] font-bold text-indigo">{i + 1}</span>
                  <span className="text-[19px] font-semibold">
                    {s.school}
                    {schoolFlags(s.classes).map((f) => (
                      <span key={f} className="ml-2 inline-block rounded-[6px] bg-marigold/25 px-2 align-middle text-[13px] font-semibold" title={t("Data-quality check, not an accusation. Real gains happen; please verify the entries.")}>
                        {t("Check this data")}: {f}
                      </span>
                    ))}
                    <span className="block text-[14px] font-normal">{s.classes.length} classes, {r.children} children, {r.assessed} checked</span>
                  </span>
                  <span className="text-[26px] font-bold text-leaf">{r.pct}%</span>
                  <AserBar counts={r.aser} />
                  <button type="button" className="no-print text-[14px] text-redpen underline" onClick={() => setSchools(schools.filter((x) => x !== s))}>
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </main>
  );
}
