import { CLASSES, switchClass } from "./classes";
import { useStore } from "./store";
import { useTri } from "./tri";

export function ClassSwitch() {
  const { db, update } = useStore();
  const tr = useTri();
  if (!db.demoMode) return null;
  return (
    <label className="grid gap-1 text-[16px] font-semibold">
      {tr("Class")}
      <select
        className="w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink"
        data-testid="class-switch"
        value={db.meta?.className || "3B"}
        onChange={(e) => {
          // read now: update() runs later, after React has put the old value back
          const name = e.target.value;
          update((current) => switchClass(current, name));
        }}
      >
        {CLASSES.map((c) => <option key={c.className} value={c.className}>{tr("Class")} {c.className} · {c.teacher}</option>)}
      </select>
    </label>
  );
}
