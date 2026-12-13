import { describe, expect, it } from "vitest";
import { parentStats } from "../copy";
import { buildSeed, findPassage, STUDENTS } from "../seed";
import { exportClass, importClass } from "../storage";
import type { Passage, Word } from "../types";
import { listenSeconds } from "../types";
import { alignReading, tokenizePassage } from "./align";
import { aserLevel } from "./aser";
import { heatmap, needLine, whoNeedsMe } from "./classview";
import { correctNames, parseAddStudent, parseCommand, parseDiagnosis, parseTeacherCommand, parseVisit, romanize } from "./commands";
import { synthesize } from "./demos";
import { applyOverride, scoreReading } from "./diagnose";
import { fold, wordsMatch } from "./normalize";
import { tagSounds } from "./notes";
import { splitAkshara } from "./syllables";

const story: Passage = {
  id: "t-story",
  lang: "en",
  level: "story",
  title: "Story",
  text: "Ravi and Meera walked to the school garden. Did you see this flower? They poured some water.",
  questions: [
    { prompt: "Where did they walk?", keywords: ["garden"] },
    { prompt: "What did they pour?", keywords: ["water"] },
  ],
};

function wordsOf(text: string, gap = 0.15): Word[] {
  let time = 0;
  return text.split(/\s+/).filter(Boolean).map((part) => {
    const start = time;
    const end = start + 0.25;
    time = end + gap;
    return { text: part.replace(/[.,?]/g, ""), start, end, confidence: 0.95 };
  });
}

describe("normalize", () => {
  it("folds the regional pairs", () => {
    expect(fold("ಶಾಲೆ")).toBe(fold("ಸಾಲೆ"));
    expect(fold("ಕೊಳ")).toBe(fold("ಕೊಲ"));
    expect(fold("शहर")).toBe(fold("सहर"));
    expect(fold("ज़रा")).toBe(fold("जरा"));
    expect(wordsMatch("ಶಾಲೆ", "ಸಾಲೆ")).toBe(true);
    expect(wordsMatch("school", "स्कूल")).toBe(true);
    expect(wordsMatch("A", "B")).toBe(false);
    expect(wordsMatch("cat", "car")).toBe(false);
  });

  it("accepts a teacher variant", () => {
    expect(wordsMatch("ba", "da", [{ from: "ba", to: "da" }])).toBe(true);
  });
});

describe("align", () => {
  const passage = tokenizePassage("cat sat mat.");

  it("marks a skip, a substitution, a self-correction and a repeat", () => {
    const skipped = alignReading(passage, wordsOf("cat mat"));
    expect(skipped.map((token) => token.status)).toEqual(["correct", "skipped", "correct"]);

    const substituted = alignReading(tokenizePassage("cat sat"), wordsOf("car sat"));
    expect(substituted[0].status).toBe("substituted");
    expect(substituted[1].status).toBe("correct");

    const fixed = alignReading(tokenizePassage("cat sat"), wordsOf("ba cat sat"));
    expect(fixed[0].status).toBe("selfCorrected");
    expect(fixed[0].falseStart).toBe("ba");
    expect(fixed[1].status).toBe("correct");

    const repeated = alignReading(tokenizePassage("cat sat"), wordsOf("cat cat sat"));
    expect(repeated.map((token) => token.status)).toEqual(["correct", "correct"]);
  });

  it("does not count the unread tail as skips", () => {
    const partial = alignReading(passage, wordsOf("cat"));
    expect(partial.map((token) => token.status)).toEqual(["correct", "unread", "unread"]);
  });

  it("drops a low-confidence fragment instead of marking it", () => {
    const tokens = tokenizePassage("one two three");
    const words: Word[] = [
      { text: "one", start: 0, end: 0.3, confidence: 0.9 },
      { text: "zzzz", start: 0.4, end: 0.6, confidence: 0.2 },
      { text: "two", start: 0.7, end: 1, confidence: 0.9 },
      { text: "three", start: 1.1, end: 1.4, confidence: 0.9 },
    ];
    const score = scoreReading({
      passage: { ...story, id: "tiny", level: "words", text: "one two three", questions: [] },
      words,
    });
    expect(score.unclear).toBe(false);
    expect(score.accuracy).toBe(1);
    expect(alignReading(tokens, words.filter((word) => word.confidence >= 0.5)).every((token) => token.status === "correct")).toBe(true);
  });
});

describe("scoring profiles", () => {
  it("separates strong, word-by-word, flat, noisy and decoding reads", () => {
    const tokens = tokenizePassage(story.text);
    const strong = scoreReading({
      passage: story,
      words: synthesize(tokens, "strong"),
      answers: ["garden", "water"],
    });
    expect(strong.unclear).toBe(false);
    expect(strong.accuracy).toBeGreaterThan(0.9);
    expect(strong.wcpm).toBeGreaterThan(65);
    expect(strong.wcpm).toBeLessThan(90);
    expect(strong.punctuation.hit / strong.punctuation.total).toBeGreaterThan(0.8);
    expect(strong.pitch).toBe("rose");
    expect(strong.style).toBe("phrase");

    const slow = scoreReading({
      passage: story,
      words: synthesize(tokens, "word"),
      answers: ["garden", "water"],
    });
    expect(slow.diagnosis).toBe("speed");
    expect(slow.style).toBe("word");
    expect(slow.hesitations).toBeGreaterThan(0);

    const flat = scoreReading({
      passage: story,
      words: synthesize(tokens, "flat"),
      answers: ["garden", "water"],
    });
    expect(flat.diagnosis).toBe("phrasing");
    expect(flat.punctuation.hit / flat.punctuation.total).toBeLessThan(0.6);
    expect(flat.pitch).toBe("flat");

    const noisy = scoreReading({ passage: story, words: synthesize(tokens, "noisy"), answers: ["hmm", "hmm"] });
    expect(noisy.unclear).toBe(true);
    expect(noisy.diagnosis).toBeNull();

    const decoding = scoreReading({
      passage: story,
      words: synthesize(tokens, "decoding"),
      answers: ["garden", "water"],
    });
    expect(decoding.diagnosis).toBe("decoding");
    expect(decoding.accuracy).toBeLessThan(0.8);
    expect(decoding.alignment.some((token) => token.status === "selfCorrected")).toBe(true);
  });

  it("assigns comprehension when the reading is solid and the answers miss", () => {
    const tokens = tokenizePassage(story.text);
    const score = scoreReading({
      passage: story,
      words: synthesize(tokens, "strong"),
      answers: ["hmm", "no"],
    });
    expect(score.diagnosis).toBe("comprehension");
    expect(score.levelAssigned).toBe("story");
  });
});

describe("commands and notes", () => {
  it("romanizes Kannada, Devanagari and Latin into one key", () => {
    expect(romanize("ರವಿ")).toBe("ravi");
    expect(romanize("रवि")).toBe("ravi");
    expect(romanize("ಕಥೆ")).toBe("kathe");
    expect(romanize("कहानी")).toBe("kahani");
    expect(romanize("स्टोरी")).toBe("stori");
    expect(romanize("Ravi")).toBe("ravi");
  });

  it("parses a code-mixed teacher command", () => {
    const parsed = parseCommand("3B, Ravi ka story test start karo", STUDENTS);
    expect(parsed.ready).toBe(true);
    expect(parsed.students[0].id).toBe("ravi");
    expect(parsed.level).toBe("story");
    expect(parsed.classId).toBe("3b");

    const hindi = parseCommand("कक्षा 3B रवि का स्टोरी टेस्ट शुरू करो", STUDENTS);
    expect(hindi.ready).toBe(true);
    expect(hindi.students[0].id).toBe("ravi");
    expect(hindi.level).toBe("story");

    const kannada = parseCommand("ರವಿ ಕಥೆ", STUDENTS);
    expect(kannada.ready).toBe(true);
    expect(kannada.classId).toBe("3b");
    expect(kannada.level).toBe("story");

    const messy = parseCommand("class teen bee, Ravi ka story wala, start karo", STUDENTS);
    expect(messy.ready).toBe(true);
    expect(messy.students[0].id).toBe("ravi");
    expect(messy.level).toBe("story");
    expect(messy.classId).toBe("3b");
  });

  it("asks the teacher to choose when two names tie", () => {
    const twins = [
      { ...STUDENTS[0], id: "ravi-a" },
      { ...STUDENTS[0], id: "ravi-b", name: "ರವಿ 2" },
    ];
    const parsed = parseCommand("Ravi story", twins);
    expect(parsed.ready).toBe(false);
    expect(parsed.students).toHaveLength(2);
  });

  it("tags ba and da from a voice note", () => {
    expect(tagSounds("Ravi ba aur da mein confuse hota hai")).toEqual(["ba/da"]);
    expect(tagSounds("ba / da")).toEqual(["ba/da"]);
  });

  it("adds a child and reads a diagnosis that ignores the negated label", () => {
    expect(parseAddStudent("Add Priya, Kannada, class 3B")).toEqual({ name: "Priya", lang: "kn" });
    expect(parseAddStudent("Add Rahul, Hindi")).toEqual({ name: "Rahul", lang: "hi" });
    expect(parseAddStudent("hello")).toBeNull();
    expect(parseDiagnosis("this is speed, not decoding")).toBe("speed");
    expect(parseDiagnosis("no speed, this is phrasing")).toBe("phrasing");
    expect(parseVisit("Sat with Imran", STUDENTS)?.id).toBe("imran");
  });
});

describe("class seed", () => {
  it("gives class 3B four weeks and the diagnoses the dashboard needs", () => {
    const now = Date.parse("2026-04-20T09:00:00Z");
    const db = buildSeed(now);
    expect(db.students).toHaveLength(30);
    for (const student of db.students) {
      const mine = db.attempts.filter((attempt) => attempt.studentId === student.id);
      expect(mine.length).toBeGreaterThanOrEqual(2);
    }
    const byId = (id: string) =>
      db.attempts
        .filter((attempt) => attempt.studentId === id)
        .sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
    // diagnoses are generated now; assert the dashboard has a spread, not fixed per-child labels
    expect(new Set(db.students.map((x) => byId(x.id).diagnosis)).size).toBeGreaterThan(1);
    expect(findPassage(db.passages, "kn", "story").text).toContain("ಕ್ಷೇತ್ರ");

    const rows = whoNeedsMe(db.students, db.attempts, now);
    const needs = rows.map((row) => row.student.id);
    expect(needs[0]).toBe("imran");
    expect(rows.find((row) => row.student.id === "imran")?.reason).toBe("No check in 7 days");
    expect(rows).toHaveLength(4);
    expect(needLine(rows)).toMatch(/^4 children need you today\./);

    const parent = parentStats(db.students[0], db.attempts, now);
    expect(parent.text).toContain(String(Math.abs(parent.delta)));

    const visited = whoNeedsMe(db.students, db.attempts, now, [
      { id: "visit-imran", studentId: "imran", at: new Date(now).toISOString() },
    ]).map((row) => row.student.id);
    expect(visited[0]).not.toBe("imran");
    expect(visited).not.toContain("imran");

    const away = whoNeedsMe(db.students, db.attempts, now, [], [
      { id: "absent-imran", studentId: "imran", at: new Date(now).toISOString() },
    ]).map((row) => row.student.id);
    expect(away).not.toContain("imran");
  });

  it("practises a hard conjunct, and keeps listen times by level", () => {
    const passage = findPassage(buildSeed().passages, "kn", "story");
    const score = scoreReading({
      passage,
      words: synthesize(tokenizePassage(passage.text), "strong"),
    });
    expect(score.practiceWord).toBe("ಕ್ಷೇತ್ರ");
    expect(listenSeconds("letters")).toBe(15);
    expect(listenSeconds("words")).toBe(30);
    expect(listenSeconds("sentences")).toBe(60);
    expect(listenSeconds("story")).toBe(60);
  });

  it("round-trips a class file and rejects a broken one", () => {
    const now = Date.parse("2026-04-20T09:00:00Z");
    const db = buildSeed(now);
    const back = importClass(exportClass(db));
    expect(back?.students).toHaveLength(db.students.length);
    expect(back?.attempts).toHaveLength(db.attempts.length);
    expect(back?.demoMode).toBe(true);
    expect(back?.visits).toEqual([]);
    expect(back?.absences).toEqual([]);
    expect(importClass("not json")).toBeNull();
    expect(importClass(JSON.stringify({ version: 1, students: [], attempts: [], passages: [] }))).toBeNull();
    expect(importClass(JSON.stringify({ version: 2, students: db.students, attempts: [], passages: [] }))).toBeNull();
  });

  it("splits a conjunct and rescores an override", () => {
    expect(splitAkshara("ಕ್ಷೇತ್ರ").length).toBeGreaterThan(1);
    const now = Date.parse("2026-04-20T09:00:00Z");
    const db = buildSeed(now);
    const attempt = db.attempts.find((item) => item.alignment.some((t) => t.status === "substituted" && !t.teacherStatus))!;
    const index = attempt.alignment.findIndex((token) => token.status === "substituted" && !token.teacherStatus);
    // applyOverride recounts machine statuses; the seed now carries teacherStatus labels, so compare against the raw count.
    const rawCorrect = attempt.alignment.filter((t) => t.status === "correct" || t.status === "selfCorrected").length;
    const passage = db.passages.find((p) => p.id === attempt.passageId)!;
    const next = applyOverride(attempt, index, "correct", passage);
    expect(next.correctWords).toBe(rawCorrect + 1);
    expect(next.accuracy).toBeGreaterThan(attempt.accuracy);
  });
});

describe("teacher voice, heatmap, ASER", () => {
  it("parses teacher commands", () => {
    expect(parseTeacherCommand("next child", STUDENTS)?.kind).toBe("next");
    expect(parseTeacherCommand("agla bachcha", STUDENTS)?.kind).toBe("next");
    expect(parseTeacherCommand("show weak readers", STUDENTS)?.kind).toBe("weak");
    expect(parseTeacherCommand("kamzor bachche", STUDENTS)?.kind).toBe("weak");
    const absent = parseTeacherCommand("mark Ravi absent", STUDENTS);
    expect(absent?.kind === "absent" && absent.student.id).toBe("ravi");
    const hai = parseTeacherCommand("Meera absent hai", STUDENTS);
    expect(hai?.kind === "absent" && hai.student.id).toBe("meera");
    expect(parseTeacherCommand("hello", STUDENTS)).toBeNull();
    const heard = correctNames("mark Rabi absent", STUDENTS);
    expect(heard).toContain("Ravi");
    expect(parseTeacherCommand(heard, STUDENTS)?.kind).toBe("absent");
  });
  it("parses filter, practice, read-next and open commands", () => {
    const t = (s: string) => parseTeacherCommand(s, STUDENTS);
    expect(t("show who is below word level")).toEqual({ kind: "filter", level: "Word" });
    expect(t("who is below NIPUN")).toEqual({ kind: "filter", level: null });
    expect(t("kaun peeche hai")).toEqual({ kind: "filter", level: null });
    expect(t("make practice for ka sound")).toMatchObject({ kind: "practice", sound: "ka", student: null });
    expect(t("ka ki practice banao")).toMatchObject({ kind: "practice", sound: "ka" });
    expect(t("ಕ ಅಭ್ಯಾಸ ಮಾಡಿ")).toMatchObject({ kind: "practice", sound: "ಕ" });
    const next = t("what should Ravi read next");
    expect(next?.kind === "readnext" && next.student.id).toBe("ravi");
    const hi = t("Ravi ko aage kya padhana hai");
    expect(hi?.kind === "readnext" && hi.student.id).toBe("ravi");
    expect(t("open syllabus")).toMatchObject({ kind: "open", to: "#/curriculum" });
    expect(t("syllabus kholo")).toMatchObject({ kind: "open", to: "#/curriculum" });
    expect(t("open library")).toMatchObject({ to: "#/content" });
    expect(t("open accuracy")).toMatchObject({ to: "#/benchmark" });
    expect(t("open school report")).toMatchObject({ to: "#/school" });
    expect(t("class sheet kholo")).toMatchObject({ to: "#/report" });
    expect(t("next child")?.kind).toBe("next");
    expect(t("the weather is nice")).toBeNull();
  });
  it("counts problem sounds across students", () => {
    const cells = heatmap(STUDENTS, [], []);
    expect(cells.find((cell) => cell.sound === "ಕ್ಷ")?.count).toBe(2);
    expect(cells[0].count).toBeGreaterThanOrEqual(cells[cells.length - 1].count);
  });
  it("maps ASER level", () => {
    expect(aserLevel("story", 0.9)).toBe("Story");
    expect(aserLevel("story", 0.4)).toBe("Paragraph");
    expect(aserLevel("letters", 0.3)).toBe("Beginner");
    expect(aserLevel("words", 0.8)).toBe("Word");
  });
});

describe("normalize: Indian ASR variation", () => {
  it("folds nukta forms (क़ ज़ फ़)", () => {
    expect(wordsMatch("क़लम", "कलम")).toBe(true);
    expect(wordsMatch("फ़ल", "फल")).toBe(true);
    expect(wordsMatch("ज़मीन", "जमीन")).toBe(true);
  });
  it("folds chandrabindu to anusvara", () => {
    expect(wordsMatch("हँस", "हंस")).toBe(true);
  });
  it("tolerates Hindi schwa-deletion halant spelling", () => {
    expect(wordsMatch("कमल्", "कमल")).toBe(true);
  });
  it("tolerates Kannada final -u / halant", () => {
    expect(wordsMatch("ಹಣ್ಣು", "ಹಣ್ಣ")).toBe(true);
    expect(wordsMatch("ಬಸ್ಸು", "ಬಸ್")).toBe(true);
  });
  it("keeps short Kannada letters distinct", () => {
    expect(wordsMatch("ಕು", "ಕ")).toBe(false);
  });
  it("ignores ZWJ/ZWNJ and visarga noise", () => {
    expect(wordsMatch("ಕ\u200cಲ", "ಕಲ")).toBe(true);
    expect(wordsMatch("नमः", "नम")).toBe(true);
  });
  it("matches English number words and digits", () => {
    expect(wordsMatch("five", "5")).toBe(true);
    expect(wordsMatch("five", "6")).toBe(false);
  });
});
