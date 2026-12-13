import { useEffect, useState } from "react";
import { useT } from "./i18n";

export function StatusBadge() {
  const { t } = useT();
  const [online, setOnline] = useState(navigator.onLine);
  const [space, setSpace] = useState(false);
  useEffect(() => {
    delete document.documentElement.dataset.text;
    delete document.documentElement.dataset.contrast;
  }, []);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const full = () => setSpace(true);
    addEventListener("online", on);
    addEventListener("offline", off);
    addEventListener("padhai-space", full);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", off);
      removeEventListener("padhai-space", full);
    };
  }, []);
  return (
    <div className="no-print fixed bottom-20 left-2 z-30 grid justify-items-start gap-1">
      {space ? <p className="max-w-[18rem] rounded-[10px] bg-marigold px-3 py-2 text-[16px] font-semibold" role="status">{t("This phone is nearly out of space. Open the report and tap Save the class file.")}</p> : null}
      {!online ? <p className="max-w-[16rem] rounded-[10px] bg-slate px-2 py-1 text-[14px] font-semibold text-chalk" role="status">{t("Speech-to-text needs the network. Demo mode still works.")}</p> : null}
    </div>
  );
}
