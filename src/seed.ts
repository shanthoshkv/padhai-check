import { parentStats } from "./copy";
import { REGIONAL_MAIN, REGIONAL_PRACTICE } from "./regional";
import { APP_SPEC, genClass, genStudents, type ClassSpec } from "./synth";
import type { ClassMeta, DB, Lang, Level, Passage, Student } from "./types";

let graded: Passage[] = [];

/** Graded passages live in a lazy chunk. Call this before buildPassages when that chunk has loaded. */
export function setGraded(items: Passage[]) {
  graded = items;
}

export function withGraded(db: DB, items: Passage[]): DB {
  const have = new Set(db.passages.map((p) => p.id));
  const add = items.filter((p) => !have.has(p.id));
  return add.length ? { ...db, passages: [...db.passages, ...add] } : db;
}

export const STUDENTS: Student[] = genStudents(APP_SPEC);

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
    ...REGIONAL_MAIN.map(([l, lv, t, x, qs]) => passage(l, lv, t, x, qs)),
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
    ...REGIONAL_PRACTICE.map(([l, lv, t, x, qs]) => passage(l, lv, t, x, qs, { practice: true })),
  ];
  const grade: Record<Level, number> = { letters: 1, words: 1, sentences: 2, paragraph: 3, story: 4 };
  const sounds: Record<string, string[]> = { kn: ["ಶ", "ಕ್ಷ", "ಬ"], hi: ["श", "क"], en: ["sh", "th"], ta: ["ழ", "ற", "ள"], te: ["శ", "క్ష", "బ"], mr: ["ळ", "श", "क"] };
  const tagged = main.map((item) => ({ ...item, grade: grade[item.level], chapter: `Unit ${grade[item.level]}`, sounds: sounds[item.lang] }));
  return [...tagged, ...graded, ...practice];
}

export function findPassage(passages: Passage[], lang: Lang, level: Level): Passage {
  const found = passages.find((item) => item.lang === lang && item.level === level && !item.practice && !item.custom);
  if (!found) throw new Error(`Missing passage ${lang} ${level}`);
  return found;
}

/** One synthetic class as a full DB. The app's own class is APP_SPEC (Grade 3B); the rest feed the school and district views. */
export function classDB(spec: ClassSpec, now = Date.now(), passages = buildPassages()): DB {
  const { students, attempts, notes } = genClass(passages, spec, now);
  return {
    version: 1,
    demoMode: true,
    students,
    passages,
    attempts,
    notes,
    variants: [],
    visits: [],
    absences: [],
    practices: [],
    meta: { school: spec.school, className: spec.className, grade: spec.grade, teacher: spec.teacher },
  };
}

export function buildSeed(now = Date.now()): DB {
  return classDB(APP_SPEC, now);
}

/** A sibling class: same generator, other quality and (optionally) stale. */
export function demoClass(meta: ClassMeta, scale: number, ageDays = 0, now = Date.now()): DB {
  const spec: ClassSpec = { ...APP_SPEC, key: `${meta.school}/${meta.className}`, hero: undefined, plant: undefined, q: scale, grade: meta.grade, today: ageDays ? 0 : 20 };
  return { ...classDB(spec, now), meta };
}

export function seedParentCheck(now = Date.now()) {
  const db = buildSeed(now);
  const ravi = db.students[0];
  return parentStats(ravi, db.attempts, now);
}

/** Self-check passages (adult/teen/college/pro). Kept out of db.passages so child screens never list them. */
const sp = (id: string, lang: Lang, audience: NonNullable<Passage["audience"]>, title: string, text: string, questions?: Passage["questions"]): Passage =>
  ({ id: `self-${id}`, lang, level: "paragraph", title, text, questions, audience });

export const SELF_PASSAGES: Passage[] = [
  sp("ad-en-bus", "en", "adult", "Bus board", "This bus goes to the market. The next bus is at nine. Please keep your ticket with you."),
  sp("ad-en-med", "en", "adult", "Medicine label", "Take one tablet after food, two times a day. Do not take more than six tablets. Keep away from children."),
  sp("ad-hi-bus", "hi", "adult", "बस का बोर्ड", "यह बस बाज़ार जाती है. अगली बस नौ बजे है. कृपया अपना टिकट अपने पास रखें."),
  sp("ad-hi-ration", "hi", "adult", "राशन कार्ड फ़ॉर्म", "अपना नाम लिखें. घर का पता लिखें. परिवार के सदस्यों की संख्या लिखें."),
  sp("ad-kn-bus", "kn", "adult", "ಬಸ್ ಫಲಕ", "ಈ ಬಸ್ ಮಾರುಕಟ್ಟೆಗೆ ಹೋಗುತ್ತದೆ. ಮುಂದಿನ ಬಸ್ ಒಂಬತ್ತು ಗಂಟೆಗೆ ಇದೆ. ದಯವಿಟ್ಟು ಟಿಕೆಟ್ ಇಟ್ಟುಕೊಳ್ಳಿ."),
  sp("ad-kn-ration", "kn", "adult", "ಪಡಿತರ ಚೀಟಿ ಅರ್ಜಿ", "ನಿಮ್ಮ ಹೆಸರು ಬರೆಯಿರಿ. ಮನೆಯ ವಿಳಾಸ ಬರೆಯಿರಿ. ಕುಟುಂಬದ ಸದಸ್ಯರ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ."),
  sp("te-en", "en", "teen", "The water cycle", "Water from the sea rises as vapour. In the sky it cools and forms clouds. Rain then falls and flows back to the sea.", [
    { prompt: "What does water form in the sky?", keywords: ["clouds", "cloud"] },
  ]),
  sp("te-hi", "hi", "teen", "जल चक्र", "समुद्र का पानी भाप बनकर ऊपर उठता है. आकाश में बादल बनते हैं. फिर बारिश होती है.", [
    { prompt: "आकाश में क्या बनते हैं?", keywords: ["बादल"] },
  ]),
  sp("te-kn", "kn", "teen", "ನೀರಿನ ಚಕ್ರ", "ಸಮುದ್ರದ ನೀರು ಆವಿಯಾಗಿ ಮೇಲೆ ಹೋಗುತ್ತದೆ. ಆಕಾಶದಲ್ಲಿ ಮೋಡಗಳಾಗುತ್ತವೆ. ನಂತರ ಮಳೆ ಬರುತ್ತದೆ.", [
    { prompt: "ಆಕಾಶದಲ್ಲಿ ಏನಾಗುತ್ತದೆ?", keywords: ["ಮೋಡ"] },
  ]),
  sp("co-interview", "en", "college", "Interview answer", "I am a final year engineering student with a strong interest in data. In my last project, I built a model that predicted delays and reduced them by twelve percent. I enjoy working in teams and learning quickly."),
  sp("co-abstract", "en", "college", "Paper abstract", "This paper studies how reading aloud improves spoken fluency in second language learners. We recorded sixty students over eight weeks. Results show a significant gain in speed and accuracy."),
  sp("pr-standup", "en", "pro", "Stand-up update", "Yesterday I finished the payment integration and fixed two critical bugs. Today I will write tests and review the open pull requests. I am blocked on access to the staging server."),
  sp("pr-pitch", "en", "pro", "Product pitch", "Our product helps small shops track stock using only their voice. There is no typing and no training needed. Customers save two hours every day and reduce waste."),
];
