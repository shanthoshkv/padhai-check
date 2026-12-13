import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { expect, it } from "vitest";

const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

it("every t(\"literal\") key has a dictionary entry", () => {
  const src = readFileSync("src/i18n.ts", "utf8");
  const have = new Set([...src.matchAll(/^\s*"((?:[^"\\]|\\.)+)":\s*\{\s*hi:/gm)].map((m) => m[1]));
  const missing: string[] = [];
  for (const f of walk("src").filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))) {
    // t("…") literals, plus <Top title="…"> (Top translates internally)
    for (const m of readFileSync(f, "utf8").matchAll(/\bt\("([^"]+)"|<Top title="([^"]+)"/g)) {
      const key = m[1] ?? m[2];
      if (!have.has(key)) missing.push(key);
    }
  }
  expect(missing).toEqual([]);
});
