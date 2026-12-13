import { useEffect, useState } from "react";
import { useT } from "./i18n";

const WEEK = 7 * 864e5;

export function StatusBadge() {
  const { t } = useT();
  const [online, setOnline] = useState(navigator.onLine);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false), h = () => setHash(location.hash);
    addEventListener("online", on);
    addEventListener("offline", off);
    addEventListener("hashchange", h);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", off);
      removeEventListener("hashchange", h);
    };
  }, []);
  if (/^#?\/?(parent|school|district|$|\?)/.test(hash)) return null; // launch + parent
  let stale = false;
  try {
    const saved = localStorage.getItem("padhai-check-backup");
    stale = !saved || Date.now() - +new Date(saved) > WEEK;
  } catch {
    /* storage blocked */
  }
  const msg = !online ? t("Offline") : stale ? t("Save class file") : "";
  if (!msg) return null;
  return (
    <span
      className={`no-print fixed right-2 top-2 z-50 rounded-full px-2 py-0.5 text-[12px] font-semibold ${online ? "bg-marigold text-ink" : "bg-slate text-chalk"}`}
      role="status"
    >
      {msg}
    </span>
  );
}
