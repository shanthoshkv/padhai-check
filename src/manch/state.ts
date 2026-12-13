import { useStore } from "../store";
import type { ManchState } from "../types";
import { uiLang } from "./strings";

export const EMPTY_MANCH: ManchState = { reps: [], sessions: [], mentors: [] };

export function useManch() {
  const { db, update } = useStore();
  const m = db.manch ?? EMPTY_MANCH;
  const ui = uiLang(db.uiLang);
  const speak = m.profile?.lang ?? "en";
  function save(next: ManchState | undefined) {
    update((current) => ({ ...current, manch: next }));
  }
  return { m, ui, speak, save };
}

export function mid(): string {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
