import type {
  AlignedToken,
  Attempt,
  Diagnosis,
  Level,
  Passage,
  Pitch,
  ReadingStyle,
  VariantPair,
  Word,
} from "../types";
import { BENCHMARK, LEVELS } from "../types";
import { alignReading, tokenizePassage } from "./align";
import { markFluency } from "./fluency";
import { wordsMatch } from "./normalize";
import { markPauses, pitchLabel } from "./punctuation";

export interface ScoreInput {
  passage: Passage;
  words: Word[];
  variants?: VariantPair[];
  /** Optional teacher calibration (calibration.ts); show "Calibrated from N" wherever used. */
  accepted?: ReadonlySet<string>;
  answers?: string[];
}

export interface Score {
  unclear: boolean;
  accuracy: number;
  correctWords: number;
  reached: number;
  wcpm: number;
  spanSec: number;
  hesitations: number;
  style: ReadingStyle;
  punctuation: { hit: number; total: number };
  pitch: Pitch;
  comprehension: number | null;
  diagnosis: Diagnosis | null;
  levelAssigned: Level;
  alignment: AlignedToken[];
  practiceWord: string;
}

const KEEP = 0.5;

export function keptWords(words: Word[]): { kept: Word[]; unclear: boolean } {
  if (!words.length) return { kept: [], unclear: true };
  const kept = words.filter((word) => word.confidence >= KEEP);
  const dropped = (words.length - kept.length) / words.length;
  const mean = kept.length ? kept.reduce((sum, word) => sum + word.confidence, 0) / kept.length : 0;
  const unclear = dropped > 0.4 || kept.length === 0 || mean < 0.55;
  return { kept, unclear };
}

export function scoreAnswers(
  passage: Passage,
  answers: string[] | undefined,
  variants: VariantPair[],
): number | null {
  const questions = passage.questions ?? [];
  if (!questions.length || passage.level === "letters" || passage.level === "words") return null;
  let hits = 0;
  questions.forEach((question, index) => {
    const answer = foldAnswer(answers?.[index] ?? "");
    const ok = question.keywords.some((keyword) => {
      if (wordsMatch(answer, keyword, variants)) return true;
      return answer.split(/\s+/).some((part) => wordsMatch(part, keyword, variants));
    });
    if (ok) hits += 1;
  });
  return hits / questions.length;
}

function foldAnswer(answer: string): string {
  return answer.normalize("NFKC").trim();
}

export function diagnose(input: {
  accuracy: number;
  wcpm: number;
  benchmark: number;
  style: ReadingStyle;
  punctRatio: number;
  comprehension: number | null;
}): Diagnosis {
  if (input.accuracy < 0.8) return "decoding";
  if (input.wcpm < input.benchmark * 0.75 || input.style === "word") return "speed";
  if (input.punctRatio < 0.6) return "phrasing";
  if (input.comprehension !== null && input.comprehension < 0.5) return "comprehension";
  const rows: [Diagnosis, number][] = [
    ["phrasing", input.punctRatio],
    ["comprehension", input.comprehension ?? 1],
    ["speed", Math.min(1, input.benchmark ? input.wcpm / input.benchmark : 1)],
    ["decoding", input.accuracy],
  ];
  rows.sort((a, b) => a[1] - b[1]);
  return rows[0][0];
}

export function moveLevel(
  current: Level,
  accuracy: number,
  wcpm: number,
  comprehension: number | null,
): Level {
  const index = LEVELS.indexOf(current);
  const benchmark = BENCHMARK[current];
  if (accuracy >= 0.9 && wcpm >= benchmark && (comprehension === null || comprehension >= 0.5)) {
    return LEVELS[Math.min(LEVELS.length - 1, index + 1)];
  }
  if (accuracy < 0.6) return LEVELS[Math.max(0, index - 1)];
  return current;
}

const FUNCTION_WORDS = new Set([
  "and", "the", "a", "an", "to", "of", "in", "on", "or", "then", "they", "some", "this", "that", "there", "were",
  "ಮತ್ತು", "ನಂತರ", "ಅಲ್ಲಿ", "ಆಗ", "ಇದು", "ಅವರು",
  "மற்றும்", "பிறகு", "அங்கே", "இது", "అది", "మరియు", "తర్వాత", "అక్కడ", "ఇది", "आणि", "नंतर", "तिथे", "मग",
  "और", "फिर", "में", "के", "को", "ने", "एक", "वह", "यह", "वहाँ",
]);

export function isFunctionWord(word: string): boolean {
  return FUNCTION_WORDS.has(word) || FUNCTION_WORDS.has(word.toLowerCase());
}

function practiceWord(alignment: AlignedToken[]): string {
  const missed = alignment.find(
    (token) => (token.status === "substituted" || token.status === "skipped") && !isFunctionWord(token.word),
  );
  if (missed) return missed.word;
  const hard = alignment.find((token) => /ಕ್ಷ|क्ष/.test(token.word) && token.status !== "unread");
  if (hard) return hard.word;
  const conjunct = alignment.find(
    (token) => /[್्\u0bcd\u0c4d]/.test(token.word) && !isFunctionWord(token.word) && token.status !== "unread",
  );
  if (conjunct) return conjunct.word;
  const content = alignment.find(
    (token) => token.status !== "unread" && !isFunctionWord(token.word) && [...token.word].length > 3,
  );
  return content?.word ?? alignment.find((token) => !isFunctionWord(token.word))?.word ?? "";
}

export function scoreReading(input: ScoreInput): Score {
  const variants = input.variants ?? [];
  const { kept, unclear } = keptWords(input.words);
  const tokens = tokenizePassage(input.passage.text);
  if (unclear) {
    return {
      unclear: true,
      accuracy: 0,
      correctWords: 0,
      reached: 0,
      wcpm: 0,
      spanSec: 0,
      hesitations: 0,
      style: "mixed",
      punctuation: { hit: 0, total: 0 },
      pitch: "none",
      comprehension: null,
      diagnosis: null,
      levelAssigned: input.passage.level,
      alignment: tokens.map((token) => ({
        word: token.word,
        punct: token.punct,
        status: "unread",
        pauseHit: null,
      })),
      practiceWord: "",
    };
  }

  const alignment = alignReading(tokens, kept, variants, input.accepted);
  const fluency = markFluency(alignment);
  const pauses = markPauses(alignment);
  const pitch = pitchLabel(alignment);
  const comprehension = scoreAnswers(input.passage, input.answers, variants);
  const reachedTokens = alignment.filter((token) => token.status !== "unread");
  const correctTokens = reachedTokens.filter(
    (token) => token.status === "correct" || token.status === "selfCorrected",
  );
  const accuracy = reachedTokens.length ? correctTokens.length / reachedTokens.length : 0;
  const wcpm = fluency.spanSec > 0 ? correctTokens.length / (fluency.spanSec / 60) : 0;
  const punctRatio = pauses.total ? pauses.hit / pauses.total : 1;
  const benchmark = BENCHMARK[input.passage.level];
  const diagnosisName = diagnose({
    accuracy,
    wcpm,
    benchmark,
    style: fluency.style,
    punctRatio,
    comprehension,
  });
  return {
    unclear: false,
    accuracy,
    correctWords: correctTokens.length,
    reached: reachedTokens.length,
    wcpm,
    spanSec: fluency.spanSec,
    hesitations: fluency.hesitations,
    style: fluency.style,
    punctuation: pauses,
    pitch,
    comprehension,
    diagnosis: diagnosisName,
    levelAssigned: moveLevel(input.passage.level, accuracy, wcpm, comprehension),
    alignment,
    practiceWord: practiceWord(alignment),
  };
}

export function toAttempt(
  score: Score,
  meta: { id: string; studentId: string; passageId: string; at: string; words: Word[]; demo?: string; audioId?: string },
): Attempt {
  return { ...score, ...meta };
}

export function applyOverride(
  attempt: Attempt,
  index: number,
  status: "correct" | "skipped" | "substituted",
  passage: Passage,
): Attempt {
  const alignment = attempt.alignment.map((token, tokenIndex) => {
    if (tokenIndex !== index) return token;
    if (status === "correct") return { ...token, status, heard: token.word, falseStart: undefined };
    if (status === "skipped") {
      return { ...token, status, heard: undefined, start: undefined, end: undefined, falseStart: undefined };
    }
    return { ...token, status, heard: token.heard && token.heard !== token.word ? token.heard : "…" };
  });
  const reachedTokens = alignment.filter((token) => token.status !== "unread");
  const correctTokens = reachedTokens.filter(
    (token) => token.status === "correct" || token.status === "selfCorrected",
  );
  const accuracy = reachedTokens.length ? correctTokens.length / reachedTokens.length : 0;
  const spanSec = attempt.spanSec || 0.3;
  const wcpm = correctTokens.length / (spanSec / 60);
  const punctTokens = alignment.filter((token) => token.punct && token.status !== "unread" && token.pauseHit != null);
  const hit = punctTokens.filter((token) => token.pauseHit).length;
  const total = alignment.filter((token) => token.punct && token.status !== "unread").length;
  const punctRatio = total ? hit / total : 1;
  const diagnosisName = diagnose({
    accuracy,
    wcpm,
    benchmark: BENCHMARK[passage.level],
    style: attempt.style,
    punctRatio,
    comprehension: attempt.comprehension,
  });
  return {
    ...attempt,
    alignment,
    accuracy,
    correctWords: correctTokens.length,
    reached: reachedTokens.length,
    wcpm,
    punctuation: { hit, total },
    diagnosis: attempt.diagnosisLocked ? attempt.diagnosis : diagnosisName,
    levelAssigned: moveLevel(passage.level, accuracy, wcpm, attempt.comprehension),
    practiceWord: practiceWord(alignment),
    unclear: false,
  };
}
