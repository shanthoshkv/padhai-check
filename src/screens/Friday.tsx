import { checkedThisWeek, levelSpread, movedUp } from "../score/day";
import { go } from "../router";
import { addStrings, useT } from "../i18n";
import dayPack from "../strings/day";
import { useStore } from "../store";
import { LEVEL_NAME, type Level } from "../types";
import { BigButton, Top } from "../ui";

addStrings(dayPack);
export function Friday() {
  const { db } = useStore();
  const { t } = useT();
  const spread = levelSpread(db);
  const up = movedUp(db);
  return (
    <main>
      <Top title={t("Head teacher sheet")} onBack={() => go("#/class")} />
      <div className="grid gap-3 pl-14 pr-4 py-4 print:pl-0">
        <p className="text-[22px] font-bold">{t("Checked this week: {n}", { n: checkedThisWeek(db) })}</p>
        <h2 className="text-[20px] font-bold">{t("Level spread")}</h2>
        <ul>
          {Object.entries(spread).map(([level, n]) => (
            <li key={level} className="text-[18px]">{level === "not yet" ? t("Not checked yet") : t(LEVEL_NAME[level as Level])} · {n}</li>
          ))}
        </ul>
        <h2 className="text-[20px] font-bold">{t("Who moved up")}</h2>
        <ul>{up.map((s) => <li key={s.id}>★ {s.name}</li>)}</ul>
        <BigButton tone="paper" onClick={() => window.print()}>{t("Print this sheet")}</BigButton>
      </div>
    </main>
  );
}
