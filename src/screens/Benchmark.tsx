import { go } from "../router";
import { anonCsv } from "../score/anon";
import { LOW_N, STATUSES, benchmark, coaching, trust } from "../score/benchmark";
import { calibrationReport, learnByLang } from "../score/calibration";
import { READ_LANGS } from "../langs";
import { useT } from "../i18n";
import { useStore } from "../store";
import { LEVEL_NAME } from "../types";
import { BigButton, Top } from "../ui";

const pct = (x: number | null) => (x === null ? "n/a" : `${(x * 100).toFixed(1)}%`);
const langName = (id: string) => READ_LANGS.find((item) => item.id === id)?.label ?? id;

export function Benchmark() {
  const { t } = useT();
  const { db } = useStore();
  const items = db.attempts
    .filter((attempt) => attempt.source !== "practice" && !attempt.unclear)
    .map((attempt) => ({ attempt, lang: db.passages.find((p) => p.id === attempt.passageId)?.lang ?? db.students.find((s) => s.id === attempt.studentId)?.lang ?? "en" }));
  const r = benchmark(items);
  const tr = trust(r);
  const cal = calibrationReport(items, LOW_N);
  const learned = learnByLang(items.filter((i) => i.attempt.reviewed));
  const pending = items.filter((item) => !item.attempt.reviewed);

  function download() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...r }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "padhai-check-benchmark.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadAnon() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([anonCsv(db)], { type: "text/csv" }));
    a.download = "padhai-check-anonymised.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const c = coaching(items.map((i) => i.attempt));
  const kinds = ["substituted", "skipped", "selfCorrected"] as const;

  return (
    <main className="pb-8">
      <Top title={t("Accuracy check")} onBack={() => go("#/class")} />
      <div className="mx-auto grid max-w-4xl gap-5 pl-14 pr-4 py-4">
        <section data-testid="trust-meter">
          {tr.pct === null ? (
            <p className="text-[19px] font-semibold">{t("Review some checks to measure accuracy")}</p>
          ) : (
            <>
              <p className="text-[22px] font-bold text-indigo">
                {t("App agrees with teachers on {p}% of words (n={n})", { p: tr.pct, n: tr.n.toLocaleString("en-IN") })}
              </p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {tr.langs.map((l) => (
                  <li key={l.lang}>
                    <div className="text-[16px] font-semibold">{langName(l.lang)}: {l.pct}% <span className="font-normal">(n={l.n})</span></div>
                    <div className="h-3 overflow-hidden rounded-[4px] border border-indigo/30" role="img" aria-label={`${l.lang} ${l.pct}%`}>
                      <div className={l.low ? "h-full bg-marigold" : "h-full bg-leaf"} style={{ width: `${l.pct}%` }} />
                    </div>
                    {l.low ? <span className="text-[14px] font-semibold text-marigold">{t("Low confidence: fewer than 50 words")}</span> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        {r.attempts === 0 ? (
          <p className="text-[19px]">
            No numbers yet. Open a reading below, listen to the recording, tap every word the machine got wrong, then press
            "I checked every word". Numbers appear once at least one reading is reviewed.
          </p>
        ) : (
          <>
            <p className="text-[18px] font-semibold">
              {r.attempts} reviewed readings. Numbers are only as good as the sample.
            </p>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Num label="Word agreement" value={pct(r.agreement)} />
              <Num label="Error precision" value={pct(r.precision)} />
              <Num label="Error recall" value={pct(r.recall)} />
              <Num label="Words compared" value={`${r.words}`} />
              <Num label="WCPM machine minus checked (mean)" value={r.wcpmMeanDiff === null ? "n/a" : r.wcpmMeanDiff.toFixed(1)} />
              <Num label="WCPM mean absolute gap" value={r.wcpmMeanAbsDiff === null ? "n/a" : r.wcpmMeanAbsDiff.toFixed(1)} />
            </dl>
            <section>
              <h2 className="text-[22px] font-bold">{t("By language")}</h2>
              <ul className="text-[18px]">
                {Object.entries(r.byLang).map(([lang, t]) => (
                  <li key={lang}>
                    {lang}: {pct(t.agreement)} agreement · {t.attempts} readings · {t.words} words
                  </li>
                ))}
              </ul>
            </section>
            <section data-testid="calibration">
              <h2 className="text-[22px] font-bold">{t("Calibration from your corrections")}</h2>
              <p className="text-[16px] text-ink/70">{t("When you repeatedly accept the same near-miss as correct, the app can learn it for that language. Tested on readings it did not learn from.")}</p>
              <ul className="text-[18px]">
                {cal.map((c) => (
                  <li key={c.lang}>
                    {langName(c.lang)}: {pct(c.before)} {"→"} {pct(c.after)} {t("agreement")}
                    {c.pairs ? <> · {t("Calibrated from {n} teacher corrections", { n: c.n })}: {learned[c.lang]!.pairs.map((p) => `${p.heard}→${p.word}`).join(", ")}</> : <> · {t("Not enough repeated corrections yet")}</>}
                    {c.low ? <div className="text-[14px] font-semibold text-marigold">{t("Too few words to trust this yet; treat it as a hint.")}</div> : null}
                  </li>
                ))}
              </ul>
            </section>
            <section className="overflow-x-auto">
              <h2 className="text-[22px] font-bold">{t("Machine (rows) vs teacher (columns)")}</h2>
              <table className="text-[16px]">
                <thead>
                  <tr>
                    <th />
                    {STATUSES.map((s) => (
                      <th key={s} className="px-2 text-right font-semibold">{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {STATUSES.map((m) => (
                    <tr key={m}>
                      <th className="pr-2 text-left font-semibold">{m}</th>
                      {STATUSES.map((h) => (
                        <td key={h} className={`px-2 text-right ${m === h ? "font-bold" : ""}`}>{r.confusion[m][h]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section>
              <h2 className="text-[22px] font-bold">{t("What you might be missing")}</h2>
              <p className="text-[16px] text-ink/70">{t("Places where your ear and the machine differ. Each is a chance to listen again, not a mistake.")}</p>
              <ul className="text-[18px]">
                {kinds.map((k) => c.teacherLenient[k] ? <li key={"t" + k}>{t("You accepted {n} words the machine heard as {k}. Worth a second listen.", { n: c.teacherLenient[k]!, k })}</li> : null)}
                {kinds.map((k) => c.machineLenient[k] ? <li key={"m" + k}>{t("You caught {n} {k} errors the machine missed. Your ear is sharper here.", { n: c.machineLenient[k]!, k })}</li> : null)}
              </ul>
            </section>
            <BigButton tone="paper" onClick={download}>Export results (JSON)</BigButton>
          </>
        )}
        <BigButton tone="paper" onClick={downloadAnon}>{t("Export anonymised CSV for researchers")}</BigButton>
        <section>
          <h2 className="text-[22px] font-bold">Not yet reviewed ({pending.length})</h2>
          <ul className="grid gap-1 text-[18px]">
            {pending.map(({ attempt }) => {
              const student = db.students.find((s) => s.id === attempt.studentId);
              const level = db.passages.find((p) => p.id === attempt.passageId)?.level;
              return (
                <li key={attempt.id}>
                  <a className="underline" href={`#/result/${attempt.id}`}>
                    {student?.name ?? "Student"} · {level ? LEVEL_NAME[level] : ""} · {attempt.at.slice(0, 10)}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}

function Num({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-rule py-2">
      <dt className="text-[15px] leading-tight text-ink/80">{label}</dt>
      <dd className="text-[28px] font-bold leading-none text-indigo">{value}</dd>
    </div>
  );
}
