import { expect, it } from "vitest";
import { applyLocale, translate } from "./i18n";

// Vite raw glob: no Node fs/path types needed, so `tsc --noEmit` passes on Vercel too.
const files = import.meta.glob("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

it("every t(\"literal\") key has a dictionary entry", () => {
  const dict = Object.entries(files).filter(([p]) => p === "./i18n.ts" || p.startsWith("./strings/")).map(([, s]) => s).join("\n");
  const have = new Set([...dict.matchAll(/^\s*"((?:[^"\\]|\\.)+)":\s*\{\s*hi:/gm)].map((m) => m[1]));
  const missing: string[] = [];
  for (const [path, text] of Object.entries(files)) {
    if (/\.test\./.test(path)) continue;
    // t("…") literals, plus <Top title="…"> (Top translates internally)
    for (const m of text.matchAll(/\bt\("([^"]+)"|<Top title="([^"]+)"/g)) {
      const key = m[1] ?? m[2];
      if (!have.has(key)) missing.push(key);
    }
  }
  expect(Object.keys(files).length).toBeGreaterThan(20);
  expect(missing).toEqual([]);
});

const EXTRA = ["ta", "te", "mr", "bn", "gu", "ml", "pa", "or", "as", "ur", "kok", "ne", "sa", "sd", "ks", "doi", "mni", "brx", "sat", "mai"];
const packs = import.meta.glob("./locales/*.json", { import: "default", eager: true }) as Record<string, Record<string, string>>;

it("every extra language translates each dictionary key and keeps placeholders", () => {
  const dict = Object.entries(files).filter(([p]) => p === "./i18n.ts" || p.startsWith("./strings/")).map(([, s]) => s).join("\n");
  const keys = [...dict.matchAll(/^\s*"((?:[^"\\]|\\.)+)":\s*\{\s*hi:/gm)].map((m) => m[1]);
  const ph = (s: string) => [...s.matchAll(/\{[A-Za-z0-9_]+\}/g)].map((m) => m[0]).sort().join(",");
  for (const code of EXTRA) {
    const pack = packs[`./locales/${code}.json`];
    expect(pack, code).toBeTruthy();
    const missing = keys.filter((k) => !(k in pack));
    const bad = keys.filter((k) => k in pack && ph(k) !== ph(pack[k]));
    const english = keys.filter((k) => k.includes(" ") && pack[k] === k);
    expect(missing, code).toEqual([]);
    expect(bad, code).toEqual([]);
    expect(english, code).toEqual([]);
  }
  applyLocale("ta", packs["./locales/ta.json"]);
  expect(translate("ta", "Back")).not.toBe("Back");
  expect(translate("hi", "Back")).not.toBe("Back");
});
