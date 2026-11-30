import { createContext, useContext, useState, type ReactNode } from "react";
import { buildSeed } from "./seed";
import { loadDB, saveDB } from "./storage";
import type { DB } from "./types";

interface Store {
  db: DB;
  update: (fn: (db: DB) => DB) => void;
  reset: () => void;
}

let warned = false;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState(loadDB);
  const update = (fn: (db: DB) => DB) => {
    setDb((prev) => {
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
