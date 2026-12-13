const PATTERNS = [
  /([^\s,.]{1,6})\s+aur\s+([^\s,.]{1,6})/giu,
  /([^\s,.]{1,6})\s+and\s+([^\s,.]{1,6})/giu,
  /([^\s,.]{1,6})\s+ಮತ್ತು\s+([^\s,.]{1,6})/giu,
  /([^\s,.]{1,6})\s+और\s+([^\s,.]{1,6})/giu,
  /([^\s,.]{1,6})\s*\/\s*([^\s,.]{1,6})/gu,
];

const IGNORE = new Set(["the", "a", "mein", "main", "hota", "hoti", "hai", "ravi", "in", "on"]);

export function tagSounds(text: string): string[] {
  const found: string[] = [];
  for (const pattern of PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const left = match[1].toLowerCase();
      const right = match[2].toLowerCase();
      if (IGNORE.has(left) || IGNORE.has(right)) continue;
      found.push(`${left}/${right}`);
    }
  }
  return [...new Set(found)];
}

const MOODS = ["tired", "sleepy", "confident", "shy", "nervous", "happy", "distracted", "hungry", "excited", "bored", "sick", "upset"];

export interface ParsedNote {
  sounds: string[];
  tags: string[];
}

/** Structured tags from a dictated note: known sounds, "confuses x/y", mood words. */
export function parseNote(text: string, known: string[] = []): ParsedNote {
  const low = text.toLowerCase();
  const pairs = tagSounds(text);
  const sounds = new Set<string>();
  for (const k of known) if (k && (/^[a-z]+$/i.test(k) ? new RegExp(`(^|[^a-z])${k.toLowerCase()}($|[^a-z])`).test(low) : low.includes(k.toLowerCase()))) sounds.add(k);
  for (const p of pairs) sounds.add(p);
  const tags = [
    ...pairs.map((p) => `confuses ${p}`),
    ...[...sounds].filter((s) => !pairs.includes(s)),
    ...MOODS.filter((m) => new RegExp(`\\b${m}\\b`).test(low)),
  ];
  return { sounds: [...sounds], tags: [...new Set(tags)] };
}

/** Dictated story transcript to clean sentences: collapse spaces, capitalise, end each with a full stop. */
export function cleanStory(raw: string): string {
  const parts = raw
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts
    .map((s) => {
      const c = s.charAt(0).toUpperCase() + s.slice(1);
      return /[.!?।]$/.test(c) ? c : `${c}.`;
    })
    .join(" ");
}
