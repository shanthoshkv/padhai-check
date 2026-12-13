import { useEffect, useState } from "react";
import { useT } from "./i18n";

const WEEK = 7 * 864e5;

export function StatusBadge() {
  const { t } = useT();
  const [online, setOnline] = useState(navigator.onLine);
  const [hash, setHash] = useState(location.hash);
  const [space, setSpace] = useState(false);
  useEffect(() => {
    delete document.documentElement.dataset.text;
    delete document.documentElement.dataset.contrast;
  }, []);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const h = () => setHash(location.hash);
    const full = () => setSpace(true);
    addEventListener("online", on);
    addEventListener("offline", off);
    addEventListener("hashchange", h);
    addEventListener("padhai-space", full);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", off);
      removeEventListener("hashchange", h);
      removeEventListener("padhai-space", full);
    };
  }, []);
  const hide = /^#?\/?(parent|school|district|$|\?)/.test(hash);
  let stale = false;
  try {
    const saved = localStorage.getItem("padhai-check-backup");
    stale = !saved || Date.now() - +new Date(saved) > WEEK;
  } catch {
    /* storage blocked */
  }
  const msg = !online ? t("Offline") : stale ? t("Save class file") : "";
  return (
    <div className="no-print fixed bottom-20 left-2 z-30 grid justify-items-start gap-1">
      {space ? <p className="max-w-[18rem] rounded-[10px] bg-marigold px-3 py-2 text-[16px] font-semibold" role="status">{t("This phone is nearly out of space. Open the report and tap Save the class file.")}</p> : null}
      {!hide && msg ? (
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${online ? "bg-marigold text-ink" : "bg-slate text-chalk"}`} role="status">
          {msg}
          {!online ? <span className="mt-1 block max-w-[16rem] text-[14px]">{t("Speech-to-text needs the network. Demo mode still works.")}</span> : null}
        </span>
      ) : null}
      {!online && hide ? <p className="max-w-[16rem] rounded-[10px] bg-slate px-2 py-1 text-[14px] font-semibold text-chalk" role="status">{t("Speech-to-text needs the network. Demo mode still works.")}</p> : null}
    </div>
  );
}
