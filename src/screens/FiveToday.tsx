import { checkedThisWeek, checkedToday, dayHash, movedUp, pickToday, treeLeaves } from "../score/day";
import { dayKey } from "../score/habit";
import { addStrings } from "../i18n";
import { go } from "../router";
import dayPack from "../strings/day";

addStrings(dayPack);
import { addAbsence } from "../storage";
import { useT } from "../i18n";
import { useStore } from "../store";
import { BigButton } from "../ui";

export function FiveToday() {
  const { db, update } = useStore();
  const { t } = useT();
  const day = dayKey();
  const five = pickToday(db, day);
  const done = five.filter((s) => checkedToday(db, s.id, day));
  const next = five.find((s) => !checkedToday(db, s.id, day));
  const leaves = treeLeaves(db);
  const up = movedUp(db);
  return (
    <section className="grid gap-3 rounded-[4px] border border-rule bg-white p-3" data-testid="todays-five">
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 36 36" className="h-14 w-14 shrink-0" aria-hidden>
          <circle cx="18" cy="18" r="15" fill="none" stroke="#CBD8EF" strokeWidth="4" />
          <circle cx="18" cy="18" r="15" fill="none" stroke="#1F2F8F" strokeWidth="4" strokeDasharray={`${five.length ? (done.length / five.length) * 94 : 0} 94`} transform="rotate(-90 18 18)" />
          <text x="18" y="22" textAnchor="middle" fontSize="11" fill="#1A1F2E">{done.length}/{five.length || 5}</text>
        </svg>
        <h2 className="text-[26px] font-bold text-indigo">{t("Today's five")}</h2>
      </div>
      <ul>
        {five.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 py-1">
            <button type="button" className="tap flex-1 text-left text-[20px] font-semibold" lang={s.lang} onClick={() => go(dayHash(five, five.indexOf(s)))}>{s.name}{checkedToday(db, s.id, day) ? " ✓" : ""}</button>
            <button type="button" className="tap rounded-[10px] px-3 text-[18px] text-ink/60" aria-label={t("Absent today")} title={t("Absent today")} onClick={() => update((cur) => addAbsence(cur, s.id))}>🚫</button>
          </li>
        ))}
      </ul>
      {five.length ? (
        next ? (
          <BigButton testId="start-five" onClick={() => go(dayHash(five, five.indexOf(next)))}>{done.length ? t("Next in today's five") : t("Start today's five")}</BigButton>
        ) : (
          <BigButton testId="review-five" onClick={() => go("#/listen")}>{t("Review today's five")}</BigButton>
        )
      ) : null}
      <section data-testid="reading-tree">
        <h3 className="text-[18px] font-bold">{t("Reading tree")}</h3>
        <p className="text-[24px] leading-snug" role="img" aria-label={String(leaves)}>{"🌿".repeat(Math.min(leaves, 30))} <span className="text-[18px] font-bold text-leaf">{leaves}</span></p>
      </section>
      {up.length ? (
        <section data-testid="moved-up">
          <h3 className="text-[18px] font-bold">{t("Who moved up")}</h3>
          <ul>{up.map((s) => <li key={s.id} className="text-[18px]">★ {s.name}</li>)}</ul>
        </section>
      ) : null}
      <button type="button" className="text-left text-[16px] font-semibold text-indigo underline" onClick={() => go("#/friday")}>{t("Head teacher sheet")}</button>
      <p className="text-[14px] text-ink/70">{t("Checked this week: {n}", { n: checkedThisWeek(db) })}</p>
    </section>
  );
}
