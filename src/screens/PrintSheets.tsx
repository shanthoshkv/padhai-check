import { go } from "../router";
import { generatePractice } from "../score/generate";
import { groupByNeed } from "../score/groups";
import { useT } from "../i18n";
import { useStore } from "../store";
import { latestCheck } from "../storage";
import { DIAGNOSIS_NAME } from "../types";
import type { DB, Lang } from "../types";
import type { Group } from "../score/groups";
import { BigButton, Top } from "../ui";

const CSS = `
.print-only-root{background:#fff;color:#000}
.sheet{break-after:page;padding:8px 0}
@media print{
  body *{visibility:hidden!important}
  .print-only-root,.print-only-root *{visibility:visible!important}
  .print-only-root{position:absolute;left:0;top:0;width:100%;background:#fff!important;color:#000!important;padding:0 12mm}
  .sheet{border:0!important;padding:0}
  .sheet:last-child{break-after:auto}
  .sheet *{color:#000!important;background:#fff!important}
}`;

type PrintGroup = Group & { lang: string };

export function sheetContent(db: DB, g: Group) {
  const counts: Record<string, number> = {};
  for (const s of g.students) counts[s.lang] = (counts[s.lang] ?? 0) + 1;
  const lang = (Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] ?? "kn") as PrintGroup["lang"];
  const L = lang as Lang;
  const wordsP = g.sound ? generatePractice(g.sound, L, db) : null;
  const sentP = g.sound ? generatePractice(g.sound, L, db, "sentences") : null;
  const words = wordsP && wordsP.level === "words" ? wordsP.text.split(/[\s,.]+/).filter(Boolean) : [];
  const fallback = db.passages.find((p) => p.lang === L && p.level === "sentences" && !p.practice) ?? db.passages.find((p) => p.lang === L && !p.practice);
  const read = sentP && sentP.level === "sentences" ? sentP.text : (fallback?.text ?? "");
  return { lang: L, words, read };
}

export function OmrSheet({ title, count }: { title: string; count: number }) {
  return (
    <div className="print-only-root">
      <style>{CSS}</style>
      <section className="sheet">
        <h1 className="text-[22px] font-bold">{title}</h1>
        <p>Practice sheet. Fill one bubble per question.</p>
        <ol className="mt-2 grid gap-1">
          {Array.from({ length: count }, (_, index) => (
            <li key={index} className="flex items-center gap-2">
              <span className="w-6">{index + 1}</span>
              {["A", "B", "C", "D"].map((letter) => (
                <span key={letter} className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-black text-[12px]">{letter}</span>
              ))}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function PrintSheets() {
  const { db } = useStore();
  const { t } = useT();
  const rows = db.students.map((student) => {
    const a = latestCheck(db, student.id);
    return { student, diagnosis: a?.diagnosis ?? null, wcpm: a && !a.unclear ? a.wcpm : null };
  });
  const groups = groupByNeed(rows);
  return (
    <main>
      <style>{CSS}</style>
      <div className="no-print">
        <Top title="Print sheets" onBack={() => go("#/practice")} />
        <div className="grid gap-2 pl-14 pr-4 py-4">
          <BigButton testId="print-now" onClick={() => window.print()}>
            {t("Print")}
          </BigButton>
          {groups.length === 0 ? <p className="text-[18px]">{t("No checks yet.")}</p> : null}
        </div>
      </div>
      <div className="print-only-root px-4 pb-8 pl-14" data-testid="print-sheets">
        {groups.map((g) => {
          const c = sheetContent(db, g);
          return (
            <section key={g.diagnosis} className="sheet mb-6 border-b-2 border-ink pb-6" data-testid="print-sheet">
              <h2 className="text-[28px] font-bold">{t(DIAGNOSIS_NAME[g.diagnosis])}{g.sound ? ` · ${g.sound}` : ""}</h2>
              <p className="mt-1 text-[18px]">{g.students.map((s) => s.name).join(", ")}</p>
              {c.words.length ? (
                <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[26px]" lang={c.lang}>
                  {c.words.map((w) => (
                    <li key={w}>
                      <span aria-hidden="true">☐ </span>
                      {w}
                    </li>
                  ))}
                </ul>
              ) : null}
              {c.read ? (
                <>
                  <h3 className="mt-6 text-[18px] font-bold">{t("Read aloud")}</h3>
                  <p className="mt-2 text-[40px] font-bold leading-snug" lang={c.lang}>{c.read}</p>
                </>
              ) : null}
              <ul className="mt-6 grid grid-cols-2 gap-2 text-[20px]">
                {g.students.map((s) => (
                  <li key={s.id} lang={s.lang}>
                    <span aria-hidden="true">☐ </span>
                    {s.name}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
