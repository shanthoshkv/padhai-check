/** One JSON file per language. Vite splits each file into its own chunk. */
const modules = import.meta.glob<Record<string, string>>("./*.json", { import: "default" });

export function loadLocale(lang: string): Promise<Record<string, string>> {
  const load = modules[`./${lang}.json`];
  return load ? load() : Promise.resolve({});
}
