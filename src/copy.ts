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
  ta: {
    letters: "இந்த எழுத்துகளைப் படி. நான் கேட்கிறேன்.",
    words: "இந்தச் சொற்களைப் படி. நான் கேட்கிறேன்.",
    sentences: "இந்த வாக்கியங்களைப் படி. நான் கேட்கிறேன்.",
    paragraph: "இந்தப் பத்தியைப் படி. நான் கேட்கிறேன்.",
    story: "இந்தக் கதையைப் படி. நான் கேட்கிறேன்.",
  },
  te: {
    letters: "ఈ అక్షరాలు చదువు. నేను వింటున్నాను.",
    words: "ఈ పదాలు చదువు. నేను వింటున్నాను.",
    sentences: "ఈ వాక్యాలు చదువు. నేను వింటున్నాను.",
    paragraph: "ఈ పేరా చదువు. నేను వింటున్నాను.",
    story: "ఈ కథ చదువు. నేను వింటున్నాను.",
  },
  mr: {
    letters: "ही अक्षरे वाच. मी ऐकत आहे.",
    words: "हे शब्द वाच. मी ऐकत आहे.",
    sentences: "ही वाक्ये वाच. मी ऐकत आहे.",
    paragraph: "हा परिच्छेद वाच. मी ऐकत आहे.",
    story: "ही गोष्ट वाच. मी ऐकत आहे.",
  },
};

const NUDGE: Record<Lang, string> = {
  en: "Keep going, you're doing well.",
  kn: "ಮುಂದುವರಿ, ನೀನು ಚೆನ್ನಾಗಿ ಮಾಡುತ್ತಿದ್ದೀಯ.",
  hi: "चलते रहो, तुम अच्छा कर रहे हो.",
  ta: "தொடர்ந்து படி, நீ நன்றாகச் செய்கிறாய்.",
  te: "చదువుతూ ఉండు, నువ్వు బాగా చేస్తున్నావు.",
  mr: "वाचत राहा, तू छान करत आहेस.",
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
  ta: {
    decoding: "நீ ஒலிகளைத் தெளிவாகச் சொன்னாய்.",
    speed: "நீ நிறுத்தாமல் படித்தாய்.",
    phrasing: "நீ முற்றுப்புள்ளியில் நன்றாக நின்றாய்.",
    comprehension: "நீ கதையைப் புரிந்துகொண்டாய்.",
  },
  te: {
    decoding: "నువ్వు శబ్దాలను స్పష్టంగా చెప్పావు.",
    speed: "నువ్వు ఆపకుండా చదివావు.",
    phrasing: "నువ్వు పూర్ణ విరామం దగ్గర బాగా ఆగావు.",
    comprehension: "నువ్వు కథను అర్థం చేసుకున్నావు.",
  },
  mr: {
    decoding: "तू आवाज स्पष्ट म्हणालास.",
    speed: "तू न थांबता वाचलेस.",
    phrasing: "तू पूर्णविरामावर छान थांबलास.",
    comprehension: "तुला गोष्ट समजली.",
  },
};

const PRACTISE: Record<Lang, string> = {
  en: "Let's practise",
  kn: "ಬಾ, ಈ ಪದ ಅಭ್ಯಾಸ ಮಾಡೋಣ",
  hi: "आओ, यह शब्द अभ्यास करें",
  ta: "வா, இந்தச் சொல்லைப் பயிற்சி செய்வோம்",
  te: "రా, ఈ పదాన్ని సాధన చేద్దాం",
  mr: "चल, हा शब्द सराव करूया",
};

const OPEN: Record<Lang, string> = { en: "Super!", kn: "Super!", hi: "शाबाश!", ta: "சபாஷ்!", te: "భేష్!", mr: "शाबास!" };

/** Parent line: [more than last week, same, less] per reading language. */
const PARENT: Record<Lang, [(n: string, w: number, d: number) => string, (n: string, w: number) => string, (n: string, w: number) => string]> = {
  en: [
    (n, w, d) => `${n} read ${w} words today, ${d} more than last week.`,
    (n, w) => `${n} read ${w} words today, the same as last week.`,
    (n, w) => `${n} read ${w} words today. We will read again tomorrow.`,
  ],
  kn: [
    (n, w, d) => `${n} ಇವತ್ತು ${w} ಪದ ಓದಿದೆ. ಕಳೆದ ವಾರಕ್ಕಿಂತ ${d} ಹೆಚ್ಚು.`,
    (n, w) => `${n} ಇವತ್ತು ${w} ಪದ ಓದಿದೆ. ಕಳೆದ ವಾರದಷ್ಟೇ.`,
    (n, w) => `${n} ಇವತ್ತು ${w} ಪದ ಓದಿದೆ. ನಾಳೆ ಮತ್ತೆ ಓದೋಣ.`,
  ],
  hi: [
    (n, w, d) => `${n} ने आज ${w} शब्द पढ़े. पिछले हफ़्ते से ${d} ज़्यादा.`,
    (n, w) => `${n} ने आज ${w} शब्द पढ़े. पिछले हफ़्ते जितने ही.`,
    (n, w) => `${n} ने आज ${w} शब्द पढ़े. कल फिर पढ़ेंगे.`,
  ],
  ta: [
    (n, w, d) => `${n} இன்று ${w} சொற்கள் படித்தார். சென்ற வாரத்தை விட ${d} அதிகம்.`,
    (n, w) => `${n} இன்று ${w} சொற்கள் படித்தார். சென்ற வாரம் போலவே.`,
    (n, w) => `${n} இன்று ${w} சொற்கள் படித்தார். நாளை மீண்டும் படிப்போம்.`,
  ],
  te: [
    (n, w, d) => `${n} ఈ రోజు ${w} పదాలు చదివారు. గత వారం కంటే ${d} ఎక్కువ.`,
    (n, w) => `${n} ఈ రోజు ${w} పదాలు చదివారు. గత వారంతో సమానం.`,
    (n, w) => `${n} ఈ రోజు ${w} పదాలు చదివారు. రేపు మళ్లీ చదువుదాం.`,
  ],
  mr: [
    (n, w, d) => `${n} ने आज ${w} शब्द वाचले. गेल्या आठवड्यापेक्षा ${d} जास्त.`,
    (n, w) => `${n} ने आज ${w} शब्द वाचले. गेल्या आठवड्याइतकेच.`,
    (n, w) => `${n} ने आज ${w} शब्द वाचले. उद्या पुन्हा वाचूया.`,
  ],
};

const UNCLEAR: Record<Lang, string> = {
  en: "Unclear audio — retest",
  kn: "ಧ್ವನಿ ಸ್ಪಷ್ಟವಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸೋಣ.",
  hi: "आवाज़ साफ़ नहीं थी. फिर से कोशिश करें.",
  ta: "குரல் தெளிவாக இல்லை. மீண்டும் முயற்சிப்போம்.",
  te: "స్వరం స్పష్టంగా లేదు. మళ్లీ ప్రయత్నిద్దాం.",
  mr: "आवाज स्पष्ट नव्हता. पुन्हा प्रयत्न करूया.",
};

export function instruct(lang: Lang, level: Level): string {
  return INSTRUCT[lang][level];
}

export function nudge(lang: Lang): string {
  return NUDGE[lang];
}

export function praise(lang: Lang, strength: Diagnosis, word: string): string {
  const open = OPEN[lang];
  const line = PRAISE[lang][strength];
  if (!word) return `${open} ${line}`;
  return `${open} ${line} ${PRACTISE[lang]} '${word}'.`;
}

const EXPR: Record<Lang, (rose: number, questions: number) => string> = {
  en: (rose, questions) => questions ? `Your voice went up at ${rose} of ${questions} questions.` : "Keep a little lift in your voice.",
  hi: (rose, questions) => questions ? `आपकी आवाज़ ${questions} में से ${rose} सवालों पर ऊपर गई.` : "आवाज़ में थोड़ा उतार-चढ़ाव रखें.",
  kn: (rose, questions) => questions ? `ನಿಮ್ಮ ಧ್ವನಿ ${questions} ರಲ್ಲಿ ${rose} ಪ್ರಶ್ನೆಗಳಲ್ಲಿ ಮೇಲೇರಿತು.` : "ಧ್ವನಿಯಲ್ಲಿ ಸ್ವಲ್ಪ ಏರಿಳಿತ ಇಡಿ.",
  ta: (rose, questions) => questions ? `உங்கள் குரல் ${questions} இல் ${rose} கேள்விகளில் உயர்ந்தது.` : "குரலில் சிறிது ஏற்ற இறக்கம் வையுங்கள்.",
  te: (rose, questions) => questions ? `మీ స్వరం ${questions} లో ${rose} ప్రశ్నలపై పైకి వెళ్లింది.` : "స్వరంలో కొంచెం హెచ్చుతగ్గు ఉంచండి.",
  mr: (rose, questions) => questions ? `तुमचा आवाज ${questions} पैकी ${rose} प्रश्नांवर वर गेला.` : "आवाजात थोडे चढउतार ठेवा.",
};

export function expressionLine(lang: Lang, rose: number, questions: number): string {
  return EXPR[lang](rose, questions);
}

export function parentSpeech(lang: Lang, name: string, words: number, delta: number): string {
  const [more, same, less] = PARENT[lang];
  return delta > 0 ? more(name, words, delta) : delta === 0 ? same(name, words) : less(name, words);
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
  return UNCLEAR[lang];
}
