import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { holdSeed, loadDB, saveDB, STORAGE_KEY } from "./storage";
import type { DB } from "./types";

const seedP = import("./seed");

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
    let stop = false;
    const id = setTimeout(() => {
      void Promise.all([import("./content/graded"), seedP]).then(([{ GRADED }, seed]) => {
        if (stop) return;
        seed.setGraded(GRADED);
        const loaded = loadDB();
        const built = loaded.students.length === 0 ? seed.buildSeed() : null;
        if (built) {
          holdSeed(built);
          setTimeout(() => { if (!localStorage.getItem(STORAGE_KEY)) saveDB(built); }, 1500);
        }
        setDb((prev) => {
          const base = prev.students.length > 0 ? prev : { ...built!, meta: prev.meta ? { ...built!.meta, ...prev.meta } : built!.meta, uiLang: prev.uiLang, demoMode: prev.demoMode, manch: prev.manch };
          stub.current = false;
          return seed.withGraded(base, GRADED);
        });
      });
    }, 100);
    return () => {
      stop = true;
      clearTimeout(id);
    };
  }, []);
  const update = (fn: (db: DB) => DB) => {
    void seedP.then((seed) => {
      setDb((prev) => {
        let current = prev;
        if (current.students.length === 0) {
          const loaded = loadDB();
          if (loaded.students.length > 0) current = loaded;
          else {
            const seeded = seed.buildSeed();
            current = { ...seeded, meta: current.meta ? { ...seeded.meta, ...current.meta } : seeded.meta, uiLang: current.uiLang, demoMode: current.demoMode, manch: current.manch };
            holdSeed(current);
          }
        }
        stub.current = false;
        const next = fn(current);
        if (!saveDB(next) && !warned) {
          warned = true;
          window.alert("This phone is out of space. Open the report and tap \"Save the class file\" now.");
          window.dispatchEvent(new CustomEvent("padhai-space"));
        }
        return next;
      });
    });
  };
  const reset = () => {
    void seedP.then((seed) => {
      const fresh = seed.buildSeed();
      holdSeed(fresh);
      saveDB(fresh);
      setDb(fresh);
    });
  };
  return <Ctx.Provider value={{ db, update, reset }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const value = useContext(Ctx);
  if (!value) throw new Error("Store missing");
  return value;
}
