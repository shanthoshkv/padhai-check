import { parentStats } from "./copy";
import { demoAnswers, synthesize, type DemoKind } from "./score/demos";
import { scoreReading, toAttempt } from "./score/diagnose";
import { tokenizePassage } from "./score/align";
import type { Attempt, DB, Lang, Level, Passage, Student } from "./types";

export const STUDENTS: Student[] = [
  { id: "ravi", name: "ರವಿ", aliases: ["ರವಿ", "Ravi", "ravi"], lang: "kn", problemSounds: ["ba/da", "ಕ್ಷ"] },
  { id: "aisha", name: "आयशा", aliases: ["आयशा", "Aisha", "aisha"], lang: "hi", problemSounds: [] },
  { id: "meera", name: "ಮೀರಾ", aliases: ["ಮೀರಾ", "Meera", "meera"], lang: "kn", problemSounds: [] },
  { id: "arjun", name: "Arjun", aliases: ["Arjun", "arjun", "अर्जुन"], lang: "en", problemSounds: [] },
  { id: "fatima", name: "ಫಾತಿಮಾ", aliases: ["ಫಾತಿಮಾ", "Fatima", "fatima"], lang: "kn", problemSounds: ["ಕ್ಷ"] },
  { id: "kiran", name: "ಕಿರಣ್", aliases: ["ಕಿರಣ್", "Kiran", "kiran"], lang: "kn", problemSounds: [] },
  { id: "lakshmi", name: "ಲಕ್ಷ್ಮಿ", aliases: ["ಲಕ್ಷ್ಮಿ", "Lakshmi", "lakshmi"], lang: "kn", problemSounds: [] },
  { id: "imran", name: "इमरान", aliases: ["इमरान", "Imran", "imran"], lang: "hi", problemSounds: [] },
  { id: "sneha", name: "ಸ್ನೇಹ", aliases: ["ಸ್ನೇಹ", "Sneha", "sneha"], lang: "kn", problemSounds: ["ಶ/ಸ"] },
  { id: "dev", name: "Dev", aliases: ["Dev", "dev"], lang: "en", problemSounds: [] },
];

const KIND: Record<string, DemoKind> = {
  ravi: "decoding",
  aisha: "strong",
  meera: "stops",
  arjun: "word",
  fatima: "decoding",
  kiran: "word",
  lakshmi: "flat",
  imran: "strong",
  sneha: "decoding",
  dev: "flat",
};

function passage(
  lang: Lang,
  level: Level,
  title: string,
  text: string,
  questions?: { prompt: string; keywords: string[] }[],
  extra?: { practice?: boolean; custom?: boolean },
): Passage {
  return {
    id: extra?.practice ? `${lang}-practice-${title}` : `${lang}-${level}`,
    lang,
    level,
    title,
    text,
    questions,
    practice: extra?.practice,
    custom: extra?.custom,
  };
}

export function buildPassages(): Passage[] {
  const main: Passage[] = [
    passage("kn", "letters", "Letters", "ಅ, ಆ, ಇ. ಈ, ಉ? ಕ, ಖ."),
    passage("kn", "words", "Words", "ಅಮ್ಮ, ಅಪ್ಪ. ಮನೆ, ನೀರು. ಶಾಲೆ? ಪುಸ್ತಕ, ಹೂವು."),
    passage("kn", "sentences", "Sentences", "ಅಮ್ಮ ಮನೆಗೆ ಬಂದರು, ಮತ್ತು ಅಪ್ಪ ನಕ್ಕರು. ರವಿ ಶಾಲೆಗೆ ಹೋದನು? ಹೌದು, ಅವನು ಪುಸ್ತಕ ತಂದನು.", [
      { prompt: "ಯಾರು ಮನೆಗೆ ಬಂದರು?", keywords: ["ಅಮ್ಮ"] },
      { prompt: "ರವಿ ಏನು ತಂದನು?", keywords: ["ಪುಸ್ತಕ"] },
    ]),
    passage(
      "kn",
      "paragraph",
      "Paragraph",
      "ರವಿ ಬೆಳಿಗ್ಗೆ ಎದ್ದನು, ಮುಖ ತೊಳೆದನು. ಅವನು ಹಾಲು ಕುಡಿದನು, ನಂತರ ಶಾಲೆಗೆ ಹೋದನು. ಶಾಲೆಯಲ್ಲಿ ಗೆಳೆಯರು ಆಟ ಆಡಿದರು. ಶಿಕ್ಷಕಿ ಒಂದು ಕಥೆ ಹೇಳಿದರು? ರವಿ ಗಮನದಿಂದ ಕೇಳಿದನು.",
      [
        { prompt: "ರವಿ ಏನು ಕುಡಿದನು?", keywords: ["ಹಾಲು"] },
        { prompt: "ಯಾರು ಕಥೆ ಹೇಳಿದರು?", keywords: ["ಶಿಕ್ಷಕಿ"] },
      ],
    ),
    passage(
      "kn",
      "story",
      "Story",
      "ರವಿ ಮತ್ತು ಮೀರಾ ಶಾಲೆಯ ತೋಟಕ್ಕೆ ಹೋದರು. ಅಲ್ಲಿ ಹೂವು, ಚಿಟ್ಟೆ, ಮತ್ತು ಒಂದು ಸಣ್ಣ ಕ್ಷೇತ್ರ ಇತ್ತು. ಮೀರಾ, ನೀನು ಈ ಹೂವನ್ನು ನೋಡಿದೆಯಾ? ರವಿ ನಕ್ಕನು. ಅವರು ನೀರು ಹಾಕಿದರು. ನಂತರ ಮನೆಗೆ ಬಂದರು. ಅಮ್ಮ, ನಾವು ತೋಟದಲ್ಲಿ ಆಡಿದೆವು. ಅಮ್ಮ ಹೇಳಿದರು, ಚೆನ್ನಾಗಿದೆ. ನಾಳೆ ಮತ್ತೆ ಹೋಗೋಣ? ರವಿ ತಲೆ ಅಲ್ಲಾಡಿಸಿದನು.",
      [
        { prompt: "ಅವರು ಎಲ್ಲಿಗೆ ಹೋದರು?", keywords: ["ತೋಟ", "ಶಾಲೆ"] },
        { prompt: "ಅವರು ಏನು ಹಾಕಿದರು?", keywords: ["ನೀರು"] },
      ],
    ),
    passage("hi", "letters", "Letters", "अ, आ, इ. ई, उ? क, ख."),
    passage("hi", "words", "Words", "माँ, पापा. घर, पानी. स्कूल? किताब, फूल."),
    passage("hi", "sentences", "Sentences", "माँ घर आईं, और पापा मुस्कुराए. क्या रवि स्कूल गया? हाँ, वह किताब लाया.", [
      { prompt: "कौन घर आईं?", keywords: ["माँ"] },
      { prompt: "रवि क्या लाया?", keywords: ["किताब"] },
    ]),
    passage(
      "hi",
      "paragraph",
      "Paragraph",
      "रवि सुबह उठा, और मुँह धोया. उसने दूध पिया, फिर स्कूल गया. स्कूल में दोस्तों ने खेल खेला. क्या शिक्षक ने एक कहानी सुनाई? रवि ने ध्यान से सुना।",
      [
        { prompt: "रवि ने क्या पिया?", keywords: ["दूध"] },
        { prompt: "किसने कहानी सुनाई?", keywords: ["शिक्षक"] },
      ],
    ),
    passage(
      "hi",
      "story",
      "Story",
      "रवि और मीरा स्कूल के बगीचे में गए. वहाँ फूल, तितली, और एक छोटा खेत था. मीरा, क्या तुमने यह फूल देखा? रवि मुस्कुराया. उन्होंने पानी दिया. फिर घर आए. माँ, हम बगीचे में खेले. माँ ने कहा, बहुत अच्छा. क्या कल फिर चलें? रवि ने हाँ कहा.",
      [
        { prompt: "वे कहाँ गए?", keywords: ["बगीचे", "स्कूल"] },
        { prompt: "उन्होंने क्या दिया?", keywords: ["पानी"] },
      ],
    ),
    passage("en", "letters", "Letters", "A, B, C. D, E? F, G, H."),
    passage("en", "words", "Words", "Mother, father. Home, water. School? Book, flower."),
    passage("en", "sentences", "Sentences", "Mother came home, and father smiled. Did Ravi go to school? Yes, he brought a book.", [
      { prompt: "Who came home?", keywords: ["Mother", "mother"] },
      { prompt: "What did Ravi bring?", keywords: ["book"] },
    ]),
    passage(
      "en",
      "paragraph",
      "Paragraph",
      "Ravi woke up, and he washed his face. He drank some milk, then he walked to school. His friends played a game. Did the teacher tell a story? Ravi listened carefully.",
      [
        { prompt: "What did Ravi drink?", keywords: ["milk"] },
        { prompt: "Who told a story?", keywords: ["teacher"] },
      ],
    ),
    passage(
      "en",
      "story",
      "Story",
      "Ravi and Meera walked to the school garden. There were flowers, a butterfly, and a small field. Meera, did you see this flower? Ravi smiled. They poured some water. Then they came home. Mother, we played in the garden. Mother said, that is lovely. Shall we go again tomorrow? Ravi nodded his head.",
      [
        { prompt: "Where did they walk?", keywords: ["garden", "school"] },
        { prompt: "What did they pour?", keywords: ["water"] },
      ],
    ),
  ];

  const practice: Passage[] = [
    passage("kn", "sentences", "bus", "ರವಿ ಬಸ್ಸಿಗೆ ಕುಳಿತನು. ಅವನು ಶಾಲೆಗೆ ಹೋದನು.", [
      { prompt: "ರವಿ ಏನರಲ್ಲಿ ಕುಳಿತನು?", keywords: ["ಬಸ್ಸು", "ಬಸ್"] },
    ], { practice: true }),
    passage("kn", "sentences", "fruit", "ಮೀರಾ ಹಣ್ಣು ತಿಂದಳು, ನಂತರ ನೀರು ಕುಡಿದಳು.", [
      { prompt: "ಮೀರಾ ಏನು ತಿಂದಳು?", keywords: ["ಹಣ್ಣು"] },
    ], { practice: true }),
    passage("kn", "sentences", "rain", "ಅಪ್ಪ ಮಳೆಯಲ್ಲಿ ಮನೆಗೆ ಬಂದರು.", [
      { prompt: "ಯಾರು ಮನೆಗೆ ಬಂದರು?", keywords: ["ಅಪ್ಪ"] },
    ], { practice: true }),
    passage("hi", "sentences", "bus", "रवि बस में बैठा. वह स्कूल गया.", [
      { prompt: "रवि किसमें बैठा?", keywords: ["बस"] },
    ], { practice: true }),
    passage("hi", "sentences", "fruit", "मीरा ने फल खाया, फिर पानी पिया.", [
      { prompt: "मीरा ने क्या खाया?", keywords: ["फल"] },
    ], { practice: true }),
    passage("hi", "sentences", "rain", "पापा बारिश में घर आए.", [
      { prompt: "कौन घर आए?", keywords: ["पापा"] },
    ], { practice: true }),
    passage("en", "sentences", "bus", "Ravi sat in the bus. He went to school.", [
      { prompt: "Where did Ravi sit?", keywords: ["bus"] },
    ], { practice: true }),
    passage("en", "sentences", "fruit", "Meera ate a fruit, then she drank water.", [
      { prompt: "What did Meera eat?", keywords: ["fruit"] },
    ], { practice: true }),
    passage("en", "sentences", "rain", "Father came home in the rain.", [
      { prompt: "Who came home?", keywords: ["Father", "father"] },
    ], { practice: true }),
  ];
  return [...main, ...practice];
}

export function findPassage(passages: Passage[], lang: Lang, level: Level): Passage {
  const found = passages.find((item) => item.lang === lang && item.level === level && !item.practice && !item.custom);
  if (!found) throw new Error(`Missing passage ${lang} ${level}`);
  return found;
}

export function buildSeed(now = Date.now()): DB {
  const passages = buildPassages();
  const attempts: Attempt[] = [];
  for (const student of STUDENTS) {
    const story = findPassage(passages, student.lang, "story");
    const kind = KIND[student.id];
    const tokens = tokenizePassage(story.text);
    const words = synthesize(tokens, kind);
    const keywords = (story.questions ?? []).map((question) => question.keywords);
    const answers = student.id === "aisha" || student.id === "imran" ? keywords.map(() => "hmm") : demoAnswers(keywords, kind);
    const score = scoreReading({ passage: story, words, answers });
    const factors = [0.72, 0.84, 0.93, 1];
    const day = 86400000;
    for (let i = 0; i < 4; i++) {
      const stale = student.id === "imran";
      const at = stale ? now - (36 - i * 7) * day : now - (i === 3 ? 0.05 : 28 - i * 7) * day;
      const copy = JSON.parse(JSON.stringify(score)) as typeof score;
      copy.wcpm = score.wcpm * factors[i];
      if (student.id === "arjun" && i < 3) copy.wcpm = score.wcpm * (1.25 - i * 0.08);
      if (student.id === "ravi" && i === 2) copy.correctWords = Math.max(0, score.correctWords - 5);
      attempts.push(
        toAttempt(copy, {
          id: `att-${student.id}-${i}`,
          studentId: student.id,
          passageId: story.id,
          at: new Date(at).toISOString(),
          words,
          demo: i === 3 ? kind : undefined,
        }),
      );
    }
  }
  return {
    version: 1,
    demoMode: true,
    students: STUDENTS,
    passages,
    attempts,
    notes: [],
    variants: [],
    visits: [],
    absences: [],
    practices: [],
  };
}

export function seedParentCheck(now = Date.now()) {
  const db = buildSeed(now);
  const ravi = db.students[0];
  return parentStats(ravi, db.attempts, now);
}
