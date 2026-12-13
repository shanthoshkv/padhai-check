import type { Diagnosis, Lang, Level, Student } from "../types";
import type { AserLevel } from "./aser";

const DEV_VOWELS: Record<string, string> = {
  अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri",
};
const DEV_SIGNS: Record<string, string> = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
  "ं": "n", "ः": "h", "ॅ": "e", "ॉ": "o",
};
const DEV_CONS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "ng",
  च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "ny",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m",
  य: "y", र: "r", ल: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h",
};
const KN_VOWELS: Record<string, string> = {
  ಅ: "a", ಆ: "a", ಇ: "i", ಈ: "i", ಉ: "u", ಊ: "u", ಋ: "ri",
  ಎ: "e", ಏ: "e", ಐ: "ai", ಒ: "o", ಓ: "o", ಔ: "au",
};
const KN_SIGNS: Record<string, string> = {
  "ಾ": "a", "ಿ": "i", "ೀ": "i", "ು": "u", "ೂ": "u", "ೃ": "ri",
  "ೆ": "e", "ೇ": "e", "ೈ": "ai", "ೊ": "o", "ೋ": "o", "ೌ": "au",
  "ಂ": "n", "ಃ": "h",
};
const KN_CONS: Record<string, string> = {
  ಕ: "k", ಖ: "kh", ಗ: "g", ಘ: "gh", ಙ: "ng",
  ಚ: "ch", ಛ: "chh", ಜ: "j", ಝ: "jh", ಞ: "ny",
  ಟ: "t", ಠ: "th", ಡ: "d", ಢ: "dh", ಣ: "n",
  ತ: "t", ಥ: "th", ದ: "d", ಧ: "dh", ನ: "n",
  ಪ: "p", ಫ: "ph", ಬ: "b", ಭ: "bh", ಮ: "m",
  ಯ: "y", ರ: "r", ಲ: "l", ವ: "v", ಳ: "l",
  ಶ: "sh", ಷ: "sh", ಸ: "s", ಹ: "h",
};

// Tamil and Telugu merge into the Kannada-named tables (disjoint code points), so romanize() handles all scripts.
Object.assign(
  KN_VOWELS,
  { அ: "a", ஆ: "a", இ: "i", ஈ: "i", உ: "u", ஊ: "u", எ: "e", ஏ: "e", ஐ: "ai", ஒ: "o", ஓ: "o", ஔ: "au" },
  { అ: "a", ఆ: "a", ఇ: "i", ఈ: "i", ఉ: "u", ఊ: "u", ఋ: "ri", ఎ: "e", ఏ: "e", ఐ: "ai", ఒ: "o", ఓ: "o", ఔ: "au" },
);
Object.assign(
  KN_SIGNS,
  { "ா": "a", "ி": "i", "ீ": "i", "ு": "u", "ூ": "u", "ெ": "e", "ே": "e", "ை": "ai", "ொ": "o", "ோ": "o", "ௌ": "au" },
  { "ా": "a", "ి": "i", "ీ": "i", "ు": "u", "ూ": "u", "ృ": "ri", "ె": "e", "ే": "e", "ై": "ai", "ొ": "o", "ో": "o", "ౌ": "au", "ం": "n", "ః": "h" },
);
Object.assign(
  KN_CONS,
  { க: "k", ங: "ng", ச: "ch", ஜ: "j", ஞ: "ny", ட: "t", ண: "n", த: "t", ந: "n", ப: "p", ம: "m", ய: "y", ர: "r", ல: "l", வ: "v", ழ: "l", ள: "l", ற: "r", ன: "n", ஷ: "sh", ஸ: "s", ஹ: "h" },
  { క: "k", ఖ: "kh", గ: "g", ఘ: "gh", ఙ: "ng", చ: "ch", ఛ: "chh", జ: "j", ఝ: "jh", ఞ: "ny", ట: "t", ఠ: "th", డ: "d", ఢ: "dh", ణ: "n", త: "t", థ: "th", ద: "d", ధ: "dh", న: "n", ప: "p", ఫ: "ph", బ: "b", భ: "bh", మ: "m", య: "y", ర: "r", ల: "l", వ: "v", ళ: "l", శ: "sh", ష: "sh", స: "s", హ: "h", ఱ: "r" },
);
const VIRAMAS = ["्", "್", "\u0bcd", "\u0c4d"];

const DEV_DIGITS = "०१२३४५६७८९";
const KN_DIGITS = "೦೧೨೩೪೫೬೭೮೯";

export function romanize(input: string): string {
  const chars = [...input.normalize("NFC")];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const digit = DEV_DIGITS.indexOf(char);
    const knDigit = KN_DIGITS.indexOf(char);
    if (digit >= 0) {
      out += String(digit);
      continue;
    }
    if (knDigit >= 0) {
      out += String(knDigit);
      continue;
    }
    if (char === "\u200c" || char === "\u200d" || char === "़" || char === "಼") continue;
    const vowel = DEV_VOWELS[char] ?? KN_VOWELS[char];
    if (vowel) {
      out += vowel;
      continue;
    }
    const cons = DEV_CONS[char] ?? KN_CONS[char];
    if (cons) {
      const next = chars[i + 1];
      if (next && VIRAMAS.includes(next)) {
        out += cons;
        i += 1;
        continue;
      }
      const sign = next ? DEV_SIGNS[next] ?? KN_SIGNS[next] : undefined;
      if (sign) {
        out += cons + sign;
        i += 1;
        const extra = chars[i + 1];
        const extraSign = extra ? DEV_SIGNS[extra] ?? KN_SIGNS[extra] : undefined;
        if (extraSign) {
          out += extraSign;
          i += 1;
        }
        continue;
      }
      out += cons + "a";
      continue;
    }
    if (/[a-zA-Z0-9]/.test(char)) out += char.toLowerCase();
    else if (/\s/.test(char)) out += " ";
  }
  return out.replace(/\s+/g, " ").trim();
}

const STOP = new Set([
  "ka", "ki", "ke", "kaa", "test", "start", "shuru", "shuruu", "karo", "kar",
  "please", "the", "a", "of", "class", "kaksha", "begin", "padhai", "check",
  "nam", "nama", "student", "for", "his", "her", "do", "to",
  "wala", "wali", "wale", "waala",
]);

const LEVELS: { level: Level; keys: string[]; native: string[] }[] = [
  { level: "letters", keys: ["letter", "letters", "akshara", "akshar", "varnamala"], native: ["ಅಕ್ಷರ", "अक्षर"] },
  { level: "words", keys: ["word", "words", "shabd", "shabda", "pada", "padagalu"], native: ["ಪದ", "शब्द"] },
  { level: "sentences", keys: ["sentence", "sentences", "vakya", "vaakya"], native: ["ವಾಕ್ಯ", "वाक्य"] },
  { level: "paragraph", keys: ["paragraph", "paragraphs", "anuchchhed", "anuchched", "para", "anuched"], native: ["ಪ್ಯಾರಾ", "अनुच्छेद"] },
  { level: "story", keys: ["story", "stories", "kathe", "kahani", "katha", "kahaani", "stori"], native: ["ಕಥೆ", "कहानी", "कथा", "ಕಥೆಯ"] },
];

export interface CommandToken {
  raw: string;
  roman: string;
}

export function commandTokens(raw: string): CommandToken[] {
  return raw
    .split(/[\s,.;:!?।]+/)
    .filter(Boolean)
    .map((part) => ({ raw: part, roman: romanize(part) }));
}

function isLevelToken(token: CommandToken): Level | null {
  for (const entry of LEVELS) {
    if (entry.native.some((native) => token.raw.includes(native))) return entry.level;
    if (entry.keys.some((key) => token.roman === key || token.roman.startsWith(key))) return entry.level;
  }
  return null;
}

function findClass(tokens: CommandToken[]): string | null {
  const spoken = tokens.map((token, index) => {
    const next = tokens[index + 1]?.roman;
    const prev = tokens[index - 1]?.roman;
    const numberWord = token.roman === "teen" || token.roman === "three";
    const sectionWord = token.roman === "bee" || token.roman === "b" || token.roman === "be";
    if (numberWord && (next === "bee" || next === "b" || next === "be")) return "3 b";
    if (sectionWord && (prev === "teen" || prev === "three")) return "";
    return token.roman;
  });
  const joined = spoken.join(" ");
  const match = joined.match(/(?:class|kaksha)?\s*([0-9])\s*([a-d])/);
  if (match) return `${match[1]}${match[2]}`;
  return null;
}

function levenshtein(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  const dp = Array(right.length + 1).fill(0);
  for (let j = 0; j <= right.length; j++) dp[j] = j;
  for (let i = 1; i <= left.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const current = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (left[i - 1] === right[j - 1] ? 0 : 1));
      prev = current;
    }
  }
  return dp[right.length];
}

export interface ParsedCommand {
  classId: string | null;
  level: Level | null;
  students: Student[];
  ready: boolean;
}

export function parseCommand(raw: string, students: Student[]): ParsedCommand {
  const tokens = commandTokens(raw);
  let level: Level | null = null;
  for (const token of tokens) {
    const found = isLevelToken(token);
    if (found) level = found;
  }
  const classId = findClass(tokens) ?? (level ? "3b" : null);
  const nameTokens = tokens.filter((token) => {
    if (!token.roman || STOP.has(token.roman)) return false;
    if (isLevelToken(token)) return false;
    if (/^[0-9]/.test(token.roman)) return false;
    return true;
  });

  const ranked = students
    .map((student) => {
      let best = 99;
      for (const alias of student.aliases) {
        const aliasRoman = romanize(alias);
        for (const token of nameTokens) {
          if (token.raw === alias || token.roman === aliasRoman) best = Math.min(best, 0);
          else if (token.roman.length >= 3 && aliasRoman.length >= 3) {
            best = Math.min(best, levenshtein(token.roman, aliasRoman));
          }
        }
      }
      return { student, best };
    })
    .filter((row) => row.best <= 2)
    .sort((a, b) => a.best - b.best);

  const top = ranked[0]?.best ?? 99;
  const matched = ranked.filter((row) => row.best === top).map((row) => row.student);
  const ready = Boolean(level && matched.length === 1);
  return { classId: ready || matched.length ? classId ?? "3b" : classId, level, students: matched, ready };
}

const COMMAND_WORDS = new Set(["mark", "absent", "open", "show", "next", "weak", "practice", "practise", "below", "read", "filter", "make", "start", "child", "who", "what"]);

/** Replace a misheard name token with the closest student name. */
export function correctNames(raw: string, students: Student[]): string {
  if (!raw.trim() || !students.length) return raw;
  const tokens = commandTokens(raw).filter((token) => token.roman && !STOP.has(token.roman) && !COMMAND_WORDS.has(token.roman) && !isLevelToken(token) && !/^[0-9]/.test(token.roman));
  let out = raw;
  for (const token of tokens) {
    let best = 99;
    let name = "";
    for (const student of students) {
      for (const alias of student.aliases) {
        const aliasRoman = romanize(alias);
        const dist = token.roman === aliasRoman || token.raw === alias ? 0 : token.roman.length >= 3 && aliasRoman.length >= 3 ? levenshtein(token.roman, aliasRoman) : 99;
        if (dist < best) {
          best = dist;
          name = student.name;
        }
      }
    }
    const close = best === 1 || (best === 2 && token.roman.length >= 5);
    if (close && name) out = out.replace(token.raw, name);
  }
  return out;
}

const ADD_WORDS = new Set(["add", "adda", "join", "new", "sere", "serisi", "jodo", "joda"]);
const LANG_WORDS = new Set(["kannada", "kanada", "hindi", "hind", "english", "angrezi", "angrez", "tamil", "telugu", "marathi"]);

export function parseAddStudent(raw: string): { name: string; lang: Lang } | null {
  const tokens = commandTokens(raw);
  const romans = tokens.map((token) => token.roman);
  const adding = romans.some((roman) => ADD_WORDS.has(roman)) || raw.includes("ಸೇರಿಸ") || raw.includes("जोड़");
  if (!adding) return null;
  let lang: Lang = "kn";
  if (romans.some((roman) => roman.startsWith("hind")) || raw.includes("हिंद")) lang = "hi";
  if (romans.some((roman) => roman.startsWith("tamil") || roman.startsWith("tamizh"))) lang = "ta";
  if (romans.some((roman) => roman.startsWith("telug"))) lang = "te";
  if (romans.some((roman) => roman.startsWith("marat"))) lang = "mr";
  if (romans.some((roman) => roman.startsWith("eng") || roman.startsWith("angrez"))) lang = "en";
  if (romans.some((roman) => roman.startsWith("kannada") || roman.startsWith("kanada")) || raw.includes("ಕನ್ನಡ")) lang = "kn";
  const name = tokens
    .filter((token) => {
      if (!token.roman || ADD_WORDS.has(token.roman) || LANG_WORDS.has(token.roman) || STOP.has(token.roman)) return false;
      if (/^[0-9]/.test(token.roman) || token.roman.length < 2) return false;
      return true;
    })
    .map((token) => token.raw)
    .join(" ");
  if (!name) return null;
  return { name, lang };
}

const DIAGNOSIS_KEYS: { name: Diagnosis; keys: string[] }[] = [
  { name: "decoding", keys: ["decoding", "decode", "sounds", "akshara"] },
  { name: "speed", keys: ["speed", "fluency", "slow", "wcpm"] },
  { name: "phrasing", keys: ["phrasing", "punctuation", "expression", "pauses", "stops"] },
  { name: "comprehension", keys: ["comprehension", "meaning", "understanding", "samajh"] },
];

export function parseDiagnosis(raw: string): Diagnosis | null {
  const roman = romanize(raw);
  const negated = new Set<Diagnosis>();
  for (const entry of DIAGNOSIS_KEYS) {
    if (entry.keys.some((key) => roman.includes(`not ${key}`) || roman.includes(`no ${key}`))) negated.add(entry.name);
  }
  for (const entry of DIAGNOSIS_KEYS) {
    if (negated.has(entry.name)) continue;
    if (entry.keys.some((key) => roman.includes(key))) return entry.name;
  }
  return null;
}

export function parseVisit(raw: string, students: Student[]): Student | null {
  const roman = romanize(raw);
  const sat = /\b(sat|sit|met|helped|visited|kulis|baitha|baith)\b/.test(roman) || raw.includes("ಕುಳಿತ") || raw.includes("बैठा");
  if (!sat) return null;
  const parsed = parseCommand(raw, students);
  return parsed.students.length === 1 ? parsed.students[0] : null;
}

export type TeacherCommand =
  | { kind: "next" }
  | { kind: "who" }
  | { kind: "check"; student: Student }
  | { kind: "weak" }
  | { kind: "absent"; student: Student }
  | { kind: "filter"; level: AserLevel | null }
  | { kind: "practice"; sound: string; student: Student | null }
  | { kind: "readnext"; student: Student }
  | { kind: "open"; to: string; label: string };

const FILTER_LEVELS: [RegExp, AserLevel][] = [
  [/\b(beginner|shuruat)\b/, "Beginner"],
  [/\b(letters?|akshar\w*)\b/, "Letter"],
  [/\b(words?|shabd\w*|pada\w*)\b/, "Word"],
  [/\b(paragraph|para|anuchch?hed|anuched)\b/, "Paragraph"],
  [/\b(story|kahani|kathe|katha)\b/, "Story"],
];

const PRACTICE_SKIP = new Set([
  "make", "create", "generate", "practice", "practise", "for", "sound", "ki", "ke", "liye", "banao", "banana",
  "kar", "karo", "do", "the", "a", "dhwani", "dhvani", "awaz", "aavaz", "svara", "swara", "shabd", "shabda",
  "shabdada", "madi", "maadi", "madu", "maadu", "me", "mere", "ek",
]);

const OPEN_PAGES: [RegExp, string, string][] = [
  [/\b(school|skool)\b/, "#/school", "school report"],
  [/\bdistrict\b/, "#/district", "district report"],
  [/\b(syllabus|curriculum|pathyakram\w*|paathyakram\w*)\b/, "#/curriculum", "syllabus"],
  [/\b(library|pustakalaya|passages)\b/, "#/content", "passage library"],
  [/\b(accuracy|benchmark)\b/, "#/benchmark", "accuracy check"],
  [/\b(sheet|report)\b/, "#/report", "class sheet"],
];

export function parseTeacherCommand(raw: string, students: Student[]): TeacherCommand | null {
  const roman = romanize(raw);
  if (/\b(absent|anupasthit|gair ?hazir)\b/.test(roman)) {
    const found = parseCommand(raw, students).students;
    return found.length === 1 ? { kind: "absent", student: found[0] } : null;
  }
  const named = () => {
    const found = parseCommand(raw, students).students;
    return found.length === 1 ? found[0] : null;
  };
  if (/\b(read|padh\w*|oda\w*)\b/.test(roman) && /\b(next|aage|agla|agle|munde|mundhe)\b/.test(roman)) {
    const student = named();
    if (student) return { kind: "readnext", student };
  }
  if (/\b(practi[cs]e|abhyas\w*)\b/.test(roman)) {
    const student = named();
    const aliases = new Set(students.flatMap((s) => s.aliases.map((a) => romanize(a))));
    const sound = commandTokens(raw).find((t) => t.roman && !PRACTICE_SKIP.has(t.roman) && !aliases.has(t.roman));
    if (sound) return { kind: "practice", sound: sound.raw, student };
  }
  if (/\b(who|kaun|yaar\w*|yar\w*)\b/.test(roman) && /\b(help|needs?|madad\w*|sahay\w*)\b/.test(roman)) return { kind: "who" };
  if (/\b(starta?|che(ck|k|ka)|testa?|shuru|ja+nch|pariksh\w*)\b/.test(roman)) {
    const student = named();
    if (student) return { kind: "check", student };
  }
  if (/\b(below|behind|under|peeche|pichhe|piche|pichche|neeche|niche|nichche|kelage|kelagina|hinde|hinda)\b/.test(roman)) {
    return { kind: "filter", level: FILTER_LEVELS.find(([re]) => re.test(roman))?.[1] ?? null };
  }
  if (/\b(open|kholo|khol|kholna|dikhao|show|go|tereyiri|tore)\b/.test(roman)) {
    const page = OPEN_PAGES.find(([re]) => re.test(roman));
    if (page) return { kind: "open", to: page[1], label: page[2] };
  }
  if (/\b(agal[ae]?|agl[ae]|next)\b/.test(roman)) return { kind: "next" };
  if (/\b(weak|kamz?j?or\w*|kamaj\w*)/.test(roman)) return { kind: "weak" };
  return null;
}
