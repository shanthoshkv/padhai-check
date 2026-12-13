import { expect, it } from "vitest";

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
