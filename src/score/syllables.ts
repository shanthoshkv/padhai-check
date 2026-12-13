import type { Lang } from "../types";

// Devanagari (Hindi/Marathi), Kannada, Tamil (pulli), Telugu viramas.
const VIRAMA = new Set(["्", "್", "\u0bcd", "\u0c4d"]);

function isVowelSign(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x093a && code <= 0x094d) ||
    (code >= 0x0901 && code <= 0x0903) ||
    (code >= 0x0cbe && code <= 0x0ccc) ||
    (code >= 0x0c80 && code <= 0x0c83) ||
    code === 0x093c ||
    code === 0x0cbc ||
    code === 0x0b82 ||
    (code >= 0x0bbe && code <= 0x0bcc) ||
    code === 0x0bd7 ||
    (code >= 0x0c00 && code <= 0x0c03) ||
    (code >= 0x0c3e && code <= 0x0c4c) ||
    (code >= 0x0c55 && code <= 0x0c56) ||
    (code >= 0x0c62 && code <= 0x0c63)
  );
}

export function splitAkshara(word: string): string[] {
  const chars = [...word];
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    current += char;
    if (VIRAMA.has(char)) continue;
    const next = chars[i + 1];
    if (next && (VIRAMA.has(next) || isVowelSign(next))) continue;
    if (isVowelSign(char) && next && isVowelSign(next)) continue;
    parts.push(current);
    current = "";
  }
  if (current) parts.push(current);
  return parts.length ? parts : [word];
}

export function syllables(word: string, lang: Lang = "kn"): string[] {
  if (!word) return [];
  if (lang === "en" && /^[\x00-\x7F]+$/.test(word)) {
    const parts = word.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]+(?=[^aeiouy]*[aeiouy])|[^aeiouy]*)?/gi);
    return parts && parts.length ? parts : [word];
  }
  return splitAkshara(word);
}

export function soundKey(word: string): string {
  const [first] = splitAkshara(word);
  return first || word;
}
