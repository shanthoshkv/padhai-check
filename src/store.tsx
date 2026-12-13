import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { buildSeed } from "./seed";
import { loadDB, saveDB, STORAGE_KEY } from "./storage";
import type { DB } from "./types";

interface Store {
  db: DB;
  update: (fn: (db: DB) => DB) => void;
  reset: () => void;
}

let warned = false;
const Ctx = createContext<Store | null>(null);

/** Launch screen only reads demoMode/uiLang, so on a first visit paint it with this and build the demo class right after. */
const STUB: DB = { version: 1, demoMode: true, students: [], passages: [], attempts: [], notes: [], variants: [], visits: [], absences: [], practices: [] };

function initial(): { db: DB; stub: boolean } {
  const first = !localStorage.getItem(STORAGE_KEY);
  const atLaunch = !location.hash || location.hash === "#" || location.hash === "#/";
  return first && atLaunch ? { db: STUB, stub: true } : { db: loadDB(), stub: false };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [init] = useState(initial);
  const stub = useRef(init.stub);
  const [db, setDb] = useState(init.db);
  useEffect(() => {
    if (!stub.current) return;
    const id = setTimeout(() => {
      if (stub.current) { stub.current = false; setDb(loadDB()); }
    }, 100);
    return () => clearTimeout(id);
  }, []);
  const update = (fn: (db: DB) => DB) => {
    setDb((prev) => {
      if (stub.current) { stub.current = false; prev = loadDB(); }
      const next = fn(prev);
      if (!saveDB(next) && !warned) {
        warned = true;
        window.alert("This phone is out of space. Open the report and tap \"Save the class file\" now.");
      }
      return next;
    });
  };
  const reset = () => {
    const fresh = buildSeed();
    saveDB(fresh);
    setDb(fresh);
  };
  return <Ctx.Provider value={{ db, update, reset }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const value = useContext(Ctx);
  if (!value) throw new Error("Store missing");
  return value;
}
