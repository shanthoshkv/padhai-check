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
