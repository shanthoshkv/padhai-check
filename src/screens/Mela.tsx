import { useEffect, useState } from "react";
import { go } from "../router";
import { demoSchoolFile } from "../score/school";
import { loadDB } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import { Top } from "../ui";

export function Mela() {
  const { db: stored } = useStore();
  const { t } = useT();
  const [db, setDb] = useState(stored);
  // Re-read storage so checks done in another tab/window show up on the projector.
  useEffect(() => {
    const id = setInterval(() => setDb(loadDB()), 5000);
    return () => clearInterval(id);
  }, []);
  const day = new Date().toDateString();
  const meta = db.meta ?? { school: "", className: "3B", grade: 3, teacher: "" };
  const done = new Set(db.attempts.filter((a) => !a.unclear && a.source !== "practice" && new Date(a.at).toDateString() === day).map((a) => a.studentId));
  const classes = [{ name: meta.className, checked: done.size, total: db.students.length }];
  // ponytail: only one real class is stored; demo mode adds sibling classes from the demo school so the wall looks full.
  if (db.demoMode)
    for (const c of demoSchoolFile().classes) if (c.className !== meta.className) classes.push({ name: c.className, checked: c.recent, total: c.children });
  const checked = classes.reduce((n, c) => n + c.checked, 0);
  const total = classes.reduce((n, c) => n + c.total, 0);
  return (
    <main data-testid="mela" className="pb-6">
      <Top title={t("Reading Mela")} onBack={() => go("#/class")} />
      <div className="mx-auto grid max-w-6xl gap-6 px-8 pt-6">
        <p className="text-[36px] md:text-[56px] font-bold leading-tight text-indigo" data-testid="mela-count">
          {t("{n} of {m} children checked today", { n: checked, m: total })}
        </p>
        {classes.map((c) => (
          <section key={c.name} className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-[40px] font-bold">{t("Class {c}", { c: c.name })}</h2>
              <span className="text-[40px] font-bold">{c.checked}/{c.total}</span>
              <button type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-5 text-[28px] font-semibold text-indigo" onClick={() => go("#/test")}>
                {t("Start checking")}
              </button>
            </div>
            <div className="h-10 w-full overflow-hidden rounded-full border-[1.5px] border-indigo">
              <div className="h-full bg-indigo transition-all" style={{ width: `${c.total ? (c.checked / c.total) * 100 : 0}%` }} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
