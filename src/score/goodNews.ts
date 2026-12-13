import { parentTip } from "../parentlink";
import type { DB } from "../types";
import { LEVELS } from "../types";

const NEWS: Record<string, { first: string; more: string; up: string }> = {
  en: { first: "{n} read today.", more: "{n} read {k} more words than last time.", up: "{n} took a step up." },
  hi: { first: "{n} ने आज पढ़ा।", more: "{n} ने पिछली बार से {k} शब्द ज़्यादा पढ़े।", up: "{n} एक कदम आगे बढ़ा।" },
  kn: { first: "{n} ಇವತ್ತು ಓದಿದರು.", more: "{n} ಹಿಂದಿನ ಬಾರಿಗಿಂತ {k} ಪದ ಹೆಚ್ಚು ಓದಿದರು.", up: "{n} ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ ಹೋದರು." },
  ta: { first: "{n} இன்று படித்தார்.", more: "{n} முன்பை விட {k} சொற்கள் அதிகம் படித்தார்.", up: "{n} ஒரு படி மேலே சென்றார்." },
  te: { first: "{n} ఈరోజు చదివారు.", more: "{n} గతసారి కంటే {k} పదాలు ఎక్కువ చదివారు.", up: "{n} ఒక అడుగు ముందుకు వెళ్లారు." },
  mr: { first: "{n} ने आज वाचले.", more: "{n} ने मागच्या वेळेपेक्षा {k} शब्द जास्त वाचले.", up: "{n} एक पाऊल पुढे गेले." },
};

const fill = (tpl: string, n: string, k = 0) => tpl.replace("{n}", n).replace("{k}", String(k));

/** One win plus the parent tip. A drop is never mentioned. */
export function goodNews(db: DB, studentId: string): { lang: string; text: string } | null {
  const student = db.students.find((s) => s.id === studentId);
  if (!student) return null;
  const mine = db.attempts.filter((a) => a.studentId === studentId && !a.unclear && a.source !== "practice").sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const last = mine.at(-1);
  if (!last) return null;
  const prev = mine.at(-2);
  const pack = NEWS[student.lang] ?? NEWS.en;
  const up = prev && LEVELS.indexOf(last.levelAssigned) > LEVELS.indexOf(prev.levelAssigned);
  const more = prev && last.correctWords > prev.correctWords;
  const line = !prev ? fill(pack.first, student.name) : up ? fill(pack.up, student.name) : more ? fill(pack.more, student.name, last.correctWords - prev.correctWords) : fill(pack.first, student.name);
  return { lang: student.lang, text: `${line} ${parentTip(last.practiceWord, student.problemSounds)}` };
}
