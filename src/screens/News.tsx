import { useState } from "react";
import { parentHash } from "../parentlink";
import { go } from "../router";
import { checkedToday, pickToday } from "../score/day";
import { goodNews } from "../score/goodNews";
import { dayKey } from "../score/habit";
import { addStrings, useT } from "../i18n";
import dayPack from "../strings/day";
import { useStore } from "../store";
import { BigButton, Top } from "../ui";

addStrings(dayPack);
export function News() {
  const { db } = useStore();
  const { t } = useT();
  const day = dayKey();
  const done = pickToday(db, day).filter((s) => checkedToday(db, s.id, day));
  const [i, setI] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const student = done[i];
  const news = student ? goodNews(db, student.id) : null;
  const text = draft ?? news?.text ?? "";
  async function send() {
    if (!student) return;
    const hash = parentHash(db, student.id);
    const link = hash ? `${location.origin}${location.pathname}${hash}` : "";
    const body = link ? `${text}\n${link}` : text;
    try {
      if (navigator.share) {
        await navigator.share({ text: body });
        return;
      }
    } catch { /* teacher cancelled or share missing */ }
    const opened = window.open(`https://wa.me/?text=${encodeURIComponent(body)}`, "_blank", "noopener");
    if (!opened) {
      await navigator.clipboard?.writeText(body);
      setNote(t("Copied"));
    }
  }
  return (
    <main>
      <Top title={t("Good news for home")} onBack={() => go("#/class")} />
      <div className="grid gap-3 pl-14 pr-4 py-4">
        {!student || !news ? <p className="text-[20px]">{t("Not checked yet")}</p> : (
          <>
            <h2 className="text-[28px] font-bold" lang={news.lang}>{student.name}</h2>
            <textarea className="min-h-32 w-full rounded-[10px] border border-indigo p-2 text-[18px]" lang={news.lang} value={text} onChange={(e) => setDraft(e.target.value)} />
            <BigButton testId="send-news" onClick={() => void send()}>{t("Send this")}</BigButton>
            <BigButton tone="paper" onClick={() => { setDraft(null); setNote(""); if (i + 1 < done.length) setI(i + 1); else go("#/class"); }}>{i + 1 < done.length ? t("Skip this child") : t("Next message")}</BigButton>
            {note ? <p>{note}</p> : null}
          </>
        )}
      </div>
    </main>
  );
}
