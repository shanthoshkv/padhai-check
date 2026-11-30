import type { Attempt, Diagnosis, Lang, Level, Student } from "./types";

const INSTRUCT: Record<Lang, Record<Level, string>> = {
  en: {
    letters: "Read these letters. I am listening.",
    words: "Read these words. I am listening.",
    sentences: "Read these sentences. I am listening.",
    paragraph: "Read this paragraph. I am listening.",
    story: "Read this story. I am listening.",
  },
  kn: {
    letters: "ಈ ಅಕ್ಷರಗಳನ್ನು ಓದು. ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
    words: "ಈ ಪದಗಳನ್ನು ಓದು. ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
    sentences: "ಈ ವಾಕ್ಯಗಳನ್ನು ಓದು. ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
    paragraph: "ಈ ಪ್ಯಾರಾವನ್ನು ಓದು. ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
    story: "ಈ ಕಥೆಯನ್ನು ಓದು. ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
  },
  hi: {
    letters: "ये अक्षर पढ़ो. मैं सुन रहा हूँ.",
    words: "ये शब्द पढ़ो. मैं सुन रहा हूँ.",
    sentences: "ये वाक्य पढ़ो. मैं सुन रहा हूँ.",
    paragraph: "यह अनुच्छेद पढ़ो. मैं सुन रहा हूँ.",
    story: "यह कहानी पढ़ो. मैं सुन रहा हूँ.",
  },
};

const NUDGE: Record<Lang, string> = {
  en: "Keep going, you're doing well.",
  kn: "ಮುಂದುವರಿ, ನೀನು ಚೆನ್ನಾಗಿ ಮಾಡುತ್ತಿದ್ದೀಯ.",
  hi: "चलते रहो, तुम अच्छा कर रहे हो.",
};

const PRAISE: Record<Lang, Record<Diagnosis, string>> = {
  en: {
    decoding: "You said so many sounds clearly.",
    speed: "You kept going, and the words came.",
    phrasing: "You stopped nicely at full stops.",
    comprehension: "You understood the story.",
  },
  kn: {
    decoding: "ನೀನು ಶಬ್ದಗಳನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿದೆ.",
    speed: "ನೀನು ನಿಲ್ಲದೆ ಓದಿದೆ.",
    phrasing: "ನೀನು ಪೂರ್ಣವಿರಾಮದಲ್ಲಿ ಚೆನ್ನಾಗಿ ನಿಲ್ಲಿಸಿದೆ.",
    comprehension: "ನೀನು ಕಥೆಯನ್ನು ಅರ್ಥ ಮಾಡಿಕೊಂಡೆ.",
  },
  hi: {
    decoding: "तुमने आवाज़ें साफ़ कहीं.",
    speed: "तुम चलते रहे, शब्द आते रहे.",
    phrasing: "तुम पूर्ण विराम पर अच्छे से रुके.",
    comprehension: "तुम कहानी समझ गए.",
  },
};

const PRACTISE: Record<Lang, string> = {
  en: "Let's practise",
  kn: "ಬಾ, ಈ ಪದ ಅಭ್ಯಾಸ ಮಾಡೋಣ",
  hi: "आओ, यह शब्द अभ्यास करें",
};

export function instruct(lang: Lang, level: Level): string {
  return INSTRUCT[lang][level];
}

export function nudge(lang: Lang): string {
  return NUDGE[lang];
}

export function praise(lang: Lang, strength: Diagnosis, word: string): string {
  const open = lang === "hi" ? "शाबाश!" : "Super!";
  const line = PRAISE[lang][strength];
  if (!word) return `${open} ${line}`;
  return `${open} ${line} ${PRACTISE[lang]} '${word}'.`;
}

export function parentSpeech(lang: Lang, name: string, words: number, delta: number): string {
  if (lang === "kn") {
    if (delta > 0) return `${name} ಇವತ್ತು ${words} ಪದ ಓದಿದೆ. ಕಳೆದ ವಾರಕ್ಕಿಂತ ${delta} ಹೆಚ್ಚು.`;
    if (delta === 0) return `${name} ಇವತ್ತು ${words} ಪದ ಓದಿದೆ. ಕಳೆದ ವಾರದಷ್ಟೇ.`;
    return `${name} ಇವತ್ತು ${words} ಪದ ಓದಿದೆ. ನಾಳೆ ಮತ್ತೆ ಓದೋಣ.`;
  }
  if (lang === "hi") {
    if (delta > 0) return `${name} ने आज ${words} शब्द पढ़े. पिछले हफ़्ते से ${delta} ज़्यादा.`;
    if (delta === 0) return `${name} ने आज ${words} शब्द पढ़े. पिछले हफ़्ते जितने ही.`;
    return `${name} ने आज ${words} शब्द पढ़े. कल फिर पढ़ेंगे.`;
  }
  if (delta > 0) return `${name} read ${words} words today, ${delta} more than last week.`;
  if (delta === 0) return `${name} read ${words} words today, the same as last week.`;
  return `${name} read ${words} words today. We will read again tomorrow.`;
}

export function parentStats(student: Student, attempts: Attempt[], now = Date.now()) {
  const mine = attempts
    .filter((attempt) => attempt.studentId === student.id && !attempt.unclear)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const latest = mine[mine.length - 1];
  const words = latest?.correctWords ?? 0;
  const prior = [...mine].reverse().find((attempt) => attempt !== latest && +new Date(attempt.at) <= now - 7 * 86400000);
  const delta = words - (prior?.correctWords ?? words);
  return {
    words,
    delta,
    text: parentSpeech(student.lang, student.name, words, delta),
    english: parentSpeech("en", student.name, words, delta),
  };
}

export function unclearSpeech(lang: Lang): string {
  if (lang === "kn") return "ಧ್ವನಿ ಸ್ಪಷ್ಟವಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸೋಣ.";
  if (lang === "hi") return "आवाज़ साफ़ नहीं थी. फिर से कोशिश करें.";
  return "Unclear audio — retest";
}
