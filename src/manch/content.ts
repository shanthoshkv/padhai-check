import { pickIndex } from "../score/habit";
import type { ManchGoal } from "../types";
import { elevatorSeconds, pauseMarks, type BankQ, type KeyPhrase } from "./score";

export interface Prompt {
  en: string;
  hi: string;
}

export const DRILLS = [
  { id: "elevator", en: "Elevator pitch", hi: "एलेवेटर पिच", kn: "ಎಲಿವೇಟರ್ ಪಿಚ್", note: "30 / 60 s" },
  { id: "jam", en: "Just a Minute", hi: "जस्ट अ मिनट", kn: "ಜಸ್ಟ್ ಎ ಮಿನಿಟ್", note: "60 s" },
  { id: "prep", en: "PREP answer", hi: "PREP जवाब", kn: "PREP ಉತ್ತರ", note: "60 s" },
  { id: "star", en: "STAR story", hi: "STAR कहानी", kn: "STAR ಕಥೆ", note: "90 s" },
  { id: "open", en: "Strong open, strong close", hi: "मज़बूत शुरुआत, मज़बूत अंत", kn: "ಬಲವಾದ ಆರಂಭ, ಬಲವಾದ ಅಂತ್ಯ", note: "2 × 15 s" },
  { id: "power", en: "Power pause", hi: "पावर पॉज़", kn: "ಪವರ್ ವಿರಾಮ", note: "45 s" },
] as const;

export const ELEVATOR: Record<ManchGoal, Prompt> = {
  job: { en: "Tell me about yourself.", hi: "अपने बारे में बताइए." },
  admission: { en: "Why this course, and why you?", hi: "यह पाठ्यक्रम क्यों, और आप क्यों?" },
  civil: { en: "Introduce yourself to the board.", hi: "बोर्ड के सामने अपना परिचय दीजिए." },
  pitch: { en: "What are you building, for whom, and why now?", hi: "आप क्या बना रहे हैं, किसके लिए, और अभी क्यों?" },
  debate: { en: "State your side in one minute.", hi: "एक मिनट में अपना पक्ष रखिए." },
  seminar: { en: "Open your talk in one minute.", hi: "एक मिनट में अपनी बात शुरू कीजिए." },
};

export const JAM: Prompt[] = [
  { en: "A city with no traffic lights", hi: "एक शहर जहाँ ट्रैफिक लाइट न हो" },
  { en: "The best meal you can cook", hi: "सबसे अच्छा खाना जो आप बना सकें" },
  { en: "A library that never closes", hi: "एक पुस्तकालय जो कभी बंद न हो" },
  { en: "Monday mornings", hi: "सोमवार की सुबह" },
  { en: "A phone with one app", hi: "एक फ़ोन जिसमें एक ही ऐप हो" },
  { en: "Rain on a tin roof", hi: "टिन की छत पर बारिश" },
  { en: "The last bench in class", hi: "कक्षा की आखिरी बेंच" },
  { en: "A train that is always late", hi: "एक ट्रेन जो हमेशा लेट हो" },
  { en: "Learning from a grandparent", hi: "दादा-दादी से सीखना" },
  { en: "A market at dawn", hi: "भोर का बाज़ार" },
  { en: "Shoes that do not fit", hi: "जूते जो फिट न हों" },
  { en: "A team with no captain", hi: "एक टीम बिना कप्तान के" },
  { en: "The first day in a new city", hi: "नए शहर का पहला दिन" },
  { en: "A clock that runs backward", hi: "एक घड़ी जो उलटी चले" },
  { en: "Sharing a small room", hi: "एक छोटा कमरा बाँटना" },
  { en: "A festival without noise", hi: "एक त्योहार बिना शोर के" },
  { en: "Writing by hand", hi: "हाथ से लिखना" },
  { en: "A bridge between two towns", hi: "दो कस्बों के बीच एक पुल" },
  { en: "The queue at a tea stall", hi: "चाय की दुकान की कतार" },
  { en: "A map with no names", hi: "एक नक्शा बिना नामों के" },
  { en: "Borrowing a book", hi: "एक किताब उधार लेना" },
  { en: "A sport you are bad at", hi: "एक खेल जिसमें आप कमज़ोर हों" },
  { en: "Night buses", hi: "रात की बसें" },
  { en: "A promise you kept", hi: "एक वादा जो आपने निभाया" },
  { en: "Growing one plant", hi: "एक पौधा उगाना" },
  { en: "The oldest shop on the street", hi: "गली की सबसे पुरानी दुकान" },
  { en: "A class with no exams", hi: "एक कक्षा बिना परीक्षा के" },
  { en: "Fixing a bicycle", hi: "साइकिल ठीक करना" },
  { en: "A song everyone knows", hi: "एक गाना जो सब जानते हों" },
  { en: "Waiting for results", hi: "नतीजों का इंतज़ार" },
  { en: "A kitchen at midnight", hi: "आधी रात की रसोई" },
  { en: "Lending your notes", hi: "अपने नोट्स उधार देना" },
  { en: "A river in summer", hi: "गर्मियों में एक नदी" },
  { en: "The view from a terrace", hi: "छत से दिखने वाला नज़ारा" },
  { en: "A job that starts at sunrise", hi: "एक काम जो सूरज निकलते ही शुरू हो" },
  { en: "Losing and finding a key", hi: "एक चाबी खोना और पाना" },
  { en: "A newspaper in two languages", hi: "दो भाषाओं का अखबार" },
  { en: "Walking instead of riding", hi: "सवारी के बजाय पैदल चलना" },
  { en: "A teacher who listened", hi: "एक शिक्षक जिन्होंने सुना" },
  { en: "The empty seat beside you", hi: "आपके बगल की खाली सीट" },
];

export const PREP: Prompt[] = [
  { en: "Should a college start the day at 8?", hi: "क्या कॉलेज का दिन 8 बजे शुरू होना चाहिए?" },
  { en: "Is a gap year a good idea?", hi: "क्या एक साल का ब्रेक अच्छा विचार है?" },
  { en: "Should group projects have one grade?", hi: "क्या समूह के काम पर एक ही अंक होने चाहिए?" },
  { en: "Is it better to specialise early?", hi: "क्या जल्दी विशेषज्ञता लेना बेहतर है?" },
  { en: "Should phones stay outside the classroom?", hi: "क्या फ़ोन कक्षा के बाहर रहने चाहिए?" },
  { en: "Is remote work fair to freshers?", hi: "क्या घर से काम नए लोगों के लिए उचित है?" },
  { en: "Should a city invest in buses or roads?", hi: "क्या शहर को बसों में लगाना चाहिए या सड़कों में?" },
  { en: "Is a short answer better than a long one?", hi: "क्या छोटा जवाब लंबे जवाब से बेहतर है?" },
];

export const STAR: Prompt[] = [
  { en: "Tell me about a time you led a small group.", hi: "एक बार के बारे में बताइए जब आपने छोटे समूह का नेतृत्व किया." },
  { en: "Tell me about a time you missed a deadline and recovered.", hi: "एक बार के बारे में बताइए जब समय चूका और आप संभले." },
  { en: "Tell me about a time you changed someone's mind.", hi: "एक बार के बारे में बताइए जब आपने किसी का मन बदला." },
  { en: "Tell me about a time you fixed a mistake of your own.", hi: "एक बार के बारे में बताइए जब आपने अपनी गलती सुधारी." },
  { en: "Tell me about a time you learned a skill fast.", hi: "एक बार के बारे में बताइए जब आपने तेज़ी से एक कौशल सीखा." },
  { en: "Tell me about a time you handled a complaint.", hi: "एक बार के बारे में बताइए जब आपने एक शिकायत संभाली." },
  { en: "Tell me about a time you had too much to do.", hi: "एक बार के बारे में बताइए जब काम बहुत ज़्यादा था." },
  { en: "Tell me about a time you helped someone else shine.", hi: "एक बार के बारे में बताइए जब आपने किसी और को चमकने दिया." },
];

export const OPENS: Prompt[] = [
  { en: "The one hour that changed my week", hi: "वह एक घंटा जिसने मेरा हफ़्ता बदल दिया" },
  { en: "What I wish I had asked sooner", hi: "जो सवाल मैं पहले पूछता" },
  { en: "A small repair with a large effect", hi: "एक छोटी मरम्मत, बड़ा असर" },
  { en: "How I explain my work to my family", hi: "मैं अपने परिवार को अपना काम कैसे समझाता हूँ" },
  { en: "The question I keep returning to", hi: "वह सवाल जिस पर मैं बार-बार लौटता हूँ" },
  { en: "What a first job should teach", hi: "पहली नौकरी क्या सिखाए" },
];

export const POWER: Prompt = {
  en: "Good morning. / I am here to talk about one change. / The change is small. / It saves an hour a day. / Thank you.",
  hi: "सुप्रभात. / मैं एक बदलाव की बात करूँगा. / बदलाव छोटा है. / इससे रोज़ एक घंटा बचता है. / धन्यवाद.",
};

export function drillLimit(id: string, goal: ManchGoal): number {
  if (id === "elevator") return elevatorSeconds(goal);
  if (id === "star") return 90;
  if (id === "open") return 15;
  if (id === "power") return 45;
  return 60;
}

export function drillPrompt(id: string, goal: ManchGoal, day: string): Prompt {
  if (id === "elevator") return ELEVATOR[goal];
  if (id === "jam") return JAM[pickIndex(day, 11, JAM.length)];
  if (id === "prep") return PREP[pickIndex(day, 12, PREP.length)];
  if (id === "star") return STAR[pickIndex(day, 13, STAR.length)];
  if (id === "open") return OPENS[pickIndex(day, 14, OPENS.length)];
  return POWER;
}

export function powerMarkCount(lang: "en" | "hi"): number {
  return pauseMarks(lang === "hi" ? POWER.hi : POWER.en);
}

export interface Persona {
  name: string;
  role: string;
  roleHi: string;
  style: "warm" | "neutral" | "tough";
}

export interface Room {
  id: "placement" | "admission" | "civil" | "investor" | "conference";
  en: string;
  hi: string;
  personas: [Persona, Persona, Persona];
  questions: BankQ[];
}

type Row = [string, 0 | 1 | 2, string, string, string, string, string, string];

function follow(key: KeyPhrase, kind: "did" | "result"): { key: KeyPhrase; en: string; hi: string } {
  if (kind === "did") {
    return {
      key,
      en: `You mentioned ${key.en}. What did you do?`,
      hi: `आपने ${key.hi} कहा. आपने क्या किया?`,
    };
  }
  return {
    key,
    en: `What was the result of ${key.en}?`,
    hi: `${key.hi} का नतीजा क्या रहा?`,
  };
}

function pack(rows: Row[]): BankQ[] {
  return rows.map(([id, persona, en, hi, k1, h1, k2, h2]) => {
    const keys = [{ en: k1, hi: h1 }, { en: k2, hi: h2 }];
    return { id, persona, en, hi, keys, follow: [follow(keys[0], "did"), follow(keys[1], "result")] };
  });
}

const placement = pack([
  ["hr1", 0, "Tell me about a time you worked on a team.", "एक बार के बारे में बताइए जब आपने टीम में काम किया.", "team", "टीम", "i did", "मैंने"],
  ["hr2", 1, "Tell me about a deadline you nearly missed.", "एक समय-सीमा के बारे में बताइए जो लगभग छूट गई.", "deadline", "समय", "result", "नतीजा"],
  ["hr3", 2, "Describe a mistake you owned.", "एक गलती बताइए जिसे आपने स्वीकार किया.", "mistake", "गलती", "fixed", "सुधारा"],
  ["hr4", 0, "When did you disagree with someone senior?", "आप किसी वरिष्ठ से कब असहमत हुए?", "disagree", "असहमत", "respect", "सम्मान"],
  ["hr5", 1, "What did you learn last year that changed your work?", "पिछले साल आपने ऐसा क्या सीखा जिसने काम बदल दिया?", "learned", "सीखा", "practice", "अभ्यास"],
  ["hr6", 2, "Tell me about a time you helped a customer.", "एक बार बताइए जब आपने एक ग्राहक की मदद की.", "customer", "ग्राहक", "solved", "हल"],
  ["hr7", 0, "How do you choose the first task on a busy day?", "व्यस्त दिन में पहला काम आप कैसे चुनते हैं?", "first", "पहले", "important", "ज़रूरी"],
  ["hr8", 1, "Tell me about feedback that was hard to hear.", "ऐसी राय बताइए जिसे सुनना कठिन था.", "feedback", "राय", "changed", "बदला"],
  ["hr9", 2, "Describe a time you took the lead.", "एक बार बताइए जब आपने नेतृत्व किया.", "lead", "नेतृत्व", "result", "परिणाम"],
  ["hr10", 0, "Tell me about a time you failed.", "एक असफलता के बारे में बताइए.", "failed", "असफल", "learned", "सीख"],
  ["hr11", 1, "How do you explain a hard idea to someone new?", "एक कठिन बात आप नए व्यक्ति को कैसे समझाते हैं?", "explain", "समझाया", "simple", "सरल"],
  ["hr12", 2, "Tell me about a time you asked for help.", "एक बार बताइए जब आपने मदद माँगी.", "help", "मदद", "asked", "माँगा"],
  ["hr13", 0, "What will you do in the first ninety days?", "पहले नब्बे दिनों में आप क्या करेंगे?", "plan", "योजना", "days", "दिन"],
  ["hr14", 1, "Tell me about a time you improved a process.", "एक बार बताइए जब आपने तरीका बेहतर किया.", "process", "तरीका", "saved", "बचाया"],
  ["hr15", 2, "Describe a conflict inside a group.", "समूह के अंदर एक विवाद बताइए.", "conflict", "विवाद", "resolved", "सुलझा"],
  ["hr16", 0, "When did you meet a quality bar you set?", "आपने अपना गुणवत्ता मानक कब पूरा किया?", "quality", "गुणवत्ता", "checked", "जाँचा"],
  ["hr17", 1, "Tell me about a calm choice under pressure.", "दबाव में एक शांत फ़ैसला बताइए.", "pressure", "दबाव", "calm", "शांत"],
  ["hr18", 2, "How did you handle an ethical grey area?", "एक धुंधले नैतिक मोड़ को आपने कैसे संभाला?", "honest", "ईमान", "choice", "चुना"],
  ["hr19", 0, "Tell me about work you are proud of.", "उस काम के बारे में बताइए जिस पर आपको गर्व है.", "proud", "गर्व", "result", "नतीजा"],
  ["hr20", 1, "How do you work with a different style?", "अलग काम करने वाले व्यक्ति के साथ आप कैसे चलते हैं?", "style", "अंदाज़", "adapted", "ढाला"],
  ["hr21", 2, "Tell me about a time you persuaded someone.", "एक बार बताइए जब आपने किसी को मनाया.", "persuaded", "मनाया", "reason", "तर्क"],
  ["hr22", 0, "What do you do when you do not know?", "जब आपको पता न हो, तब आप क्या करते हैं?", "found", "खोजा", "asked", "पूछा"],
  ["hr23", 1, "Tell me about a time you were fully prepared.", "एक बार बताइए जब आप पूरी तरह तैयार थे.", "prepared", "तैयार", "ready", "तैयारी"],
  ["hr24", 2, "Why this kind of role, and why now?", "इस तरह की भूमिका क्यों, और अभी क्यों?", "role", "भूमिका", "now", "अभी"],
  ["hr25", 0, "What should we have asked you?", "हमें आपसे कौन सा सवाल पूछना चाहिए था?", "question", "सवाल", "answer", "जवाब"],
]);

const admission = pack([
  ["ad1", 0, "Why this course, in your own words?", "यह पाठ्यक्रम क्यों, अपने शब्दों में?", "course", "पाठ्यक्रम", "i want", "मैं चाहता"],
  ["ad2", 1, "Tell me about a book that changed a view you held.", "एक किताब बताइए जिसने आपकी राय बदली.", "book", "किताब", "changed", "बदली"],
  ["ad3", 2, "Who taught you to work hard, and how?", "किसने आपको मेहनत करना सिखाया, और कैसे?", "teacher", "शिक्षक", "how", "कैसे"],
  ["ad4", 0, "Tell me about a setback in school.", "स्कूल की एक ठोकर के बारे में बताइए.", "setback", "ठोकर", "next", "आगे"],
  ["ad5", 1, "Describe a project you finished.", "एक परियोजना बताइए जिसे आपने पूरा किया.", "project", "परियोजना", "finished", "पूरा"],
  ["ad6", 2, "How will you contribute on campus?", "कैंपस पर आप क्या जोड़ेंगे?", "campus", "कैंपस", "contribute", "जोड़"],
  ["ad7", 0, "Tell me about a time you changed your mind.", "एक बार बताइए जब आपने अपना मन बदला.", "mind", "मन", "because", "क्योंकि"],
  ["ad8", 1, "Tell me about a time you taught someone.", "एक बार बताइए जब आपने किसी को सिखाया.", "taught", "सिखाया", "they", "उन्हें"],
  ["ad9", 2, "What skill do you still lack?", "कौन सा कौशल अभी भी कम है?", "skill", "कौशल", "practice", "अभ्यास"],
  ["ad10", 0, "Tell me about a risk you took in class.", "कक्षा में लिया गया एक जोखिम बताइए.", "risk", "जोखिम", "learned", "सीखा"],
  ["ad11", 1, "Describe a group assignment.", "एक समूह कार्य बताइए.", "group", "समूह", "my part", "मेरा हिस्सा"],
  ["ad12", 2, "How do you handle a new city?", "नए शहर में आप कैसे ढलते हैं?", "city", "शहर", "plan", "योजना"],
  ["ad13", 0, "What will you read this year?", "इस साल आप क्या पढ़ेंगे?", "read", "पढ़", "why", "क्यों"],
  ["ad14", 1, "Tell me about a presentation you gave.", "एक प्रस्तुति के बारे में बताइए.", "presentation", "प्रस्तुति", "audience", "श्रोता"],
  ["ad15", 2, "Tell me about a subject you found hard.", "एक कठिन विषय के बारे में बताइए.", "subject", "विषय", "improved", "सुधारा"],
  ["ad16", 0, "Why not a different college?", "कोई और कॉलेज क्यों नहीं?", "because", "क्योंकि", "fit", "मेल"],
  ["ad17", 1, "Who challenged you, and what did you do?", "किसने आपको चुनौती दी, और आपने क्या किया?", "challenge", "चुनौती", "i did", "मैंने"],
  ["ad18", 2, "What do you do outside class?", "कक्षा के बाहर आप क्या करते हैं?", "outside", "बाहर", "learned", "सीखा"],
  ["ad19", 0, "Tell me about a time you were judged unfairly.", "एक बार बताइए जब आप पर गलत राय बनी.", "unfair", "गलत", "response", "जवाब"],
  ["ad20", 1, "What question do you keep asking?", "आप बार-बार कौन सा सवाल पूछते हैं?", "question", "सवाल", "because", "क्योंकि"],
  ["ad21", 2, "How do you prepare the night before?", "एक रात पहले आप कैसे तैयारी करते हैं?", "night", "रात", "plan", "योजना"],
  ["ad22", 0, "Tell me about a grade you earned the hard way.", "एक अंक बताइए जो मेहनत से आया.", "grade", "अंक", "work", "मेहनत"],
  ["ad23", 1, "What will you ask your professors?", "आप अपने प्राध्यापकों से क्या पूछेंगे?", "ask", "पूछ", "learn", "सीख"],
  ["ad24", 2, "How do you want to be different in a year?", "एक साल में आप कैसे अलग होना चाहते हैं?", "year", "साल", "different", "अलग"],
  ["ad25", 0, "What should this board know that is not on the form?", "फॉर्म पर नहीं है, वह बात बोर्ड को क्या जाननी चाहिए?", "form", "फॉर्म", "know", "जान"],
]);

const civil = pack([
  ["cv1", 0, "Describe a local problem you have seen yourself.", "एक स्थानीय समस्या बताइए जो आपने खुद देखी.", "problem", "समस्या", "seen", "देखी"],
  ["cv2", 1, "How would you explain a public scheme to a neighbour?", "एक सार्वजनिक योजना आप पड़ोसी को कैसे समझाएँगे?", "scheme", "योजना", "neighbour", "पड़ोसी"],
  ["cv3", 2, "Tell me about a time you had to say no.", "एक बार बताइए जब आपको ना कहना पड़ा.", "no", "ना", "because", "क्योंकि"],
  ["cv4", 0, "What does fairness look like in a queue?", "कतार में निष्पक्षता कैसी दिखती है?", "fair", "निष्पक्ष", "queue", "कतार"],
  ["cv5", 1, "Tell me about a time you listened before acting.", "एक बार बताइए जब आपने करने से पहले सुना.", "listened", "सुना", "then", "फिर"],
  ["cv6", 2, "A budget can fund one of two things. How do you choose?", "बजट दो में से एक को दे सकता है. आप कैसे चुनेंगे?", "budget", "बजट", "choose", "चुन"],
  ["cv7", 0, "Describe a citizen complaint and a proper reply.", "एक नागरिक शिकायत और उचित जवाब बताइए.", "complaint", "शिकायत", "reply", "जवाब"],
  ["cv8", 1, "What data would you trust before a decision?", "फ़ैसले से पहले आप किस आँकड़े पर भरोसा करेंगे?", "data", "आँकड़ा", "trust", "भरोसा"],
  ["cv9", 2, "Tell me about a time you were wrong in public.", "एक बार बताइए जब आप सार्वजनिक रूप से गलत थे.", "wrong", "गलत", "corrected", "सुधारा"],
  ["cv10", 0, "How should a new officer spend the first month?", "एक नए अधिकारी को पहला महीना कैसे बिताना चाहिए?", "month", "महीना", "visit", "दौरा"],
  ["cv11", 1, "Explain a rule as if to a student.", "एक नियम ऐसे समझाइए जैसे किसी विद्यार्थी को.", "rule", "नियम", "simple", "सरल"],
  ["cv12", 2, "What is a conflict of interest, with an example?", "हितों का टकराव क्या है, एक उदाहरण के साथ?", "interest", "हित", "example", "उदाहरण"],
  ["cv13", 0, "Tell me about a flood, a heat wave, or a local crisis.", "बाढ़, गर्मी, या स्थानीय संकट के बारे में बताइए.", "crisis", "संकट", "people", "लोग"],
  ["cv14", 1, "Which public service would you repair first?", "कौन सी सार्वजनिक सेवा आप पहले सुधारेंगे?", "service", "सेवा", "first", "पहले"],
  ["cv15", 2, "How do you stay calm when someone is angry?", "कोई गुस्से में हो तो आप शांत कैसे रहते हैं?", "angry", "गुस्सा", "calm", "शांत"],
  ["cv16", 0, "What did a hobby teach you about patience?", "एक शौक ने आपको धैर्य के बारे में क्या सिखाया?", "hobby", "शौक", "patience", "धैर्य"],
  ["cv17", 1, "Name a technology that could help a small office.", "एक तकनीक बताइए जो छोटे दफ़्तर की मदद करे.", "technology", "तकनीक", "office", "दफ़्तर"],
  ["cv18", 2, "Why a public board, not a private job?", "निजी नौकरी नहीं, सार्वजनिक बोर्ड क्यों?", "public", "सार्वजनिक", "because", "क्योंकि"],
  ["cv19", 0, "What is weak in your preparation today?", "आज आपकी तैयारी में क्या कमज़ोर है?", "weak", "कमज़ोर", "plan", "योजना"],
  ["cv20", 1, "Describe an issue in your own state or district.", "अपने राज्य या ज़िले का एक मुद्दा बताइए.", "district", "ज़िला", "issue", "मुद्दा"],
  ["cv21", 2, "How would you run a meeting that must end on time?", "समय पर खत्म होने वाली बैठक आप कैसे चलाएँगे?", "meeting", "बैठक", "time", "समय"],
  ["cv22", 0, "Tell me about a time you shared credit.", "एक बार बताइए जब आपने श्रेय बाँटा.", "credit", "श्रेय", "team", "टीम"],
  ["cv23", 1, "What would you write in a one-page note?", "एक पन्ने की टिप्पणी में आप क्या लिखेंगे?", "note", "टिप्पणी", "point", "बात"],
  ["cv24", 2, "How do you check a rumour before repeating it?", "अफ़वाह दोहराने से पहले आप क्या जाँचते हैं?", "rumour", "अफ़वाह", "check", "जाँच"],
  ["cv25", 0, "What question should the board have asked?", "बोर्ड को कौन सा सवाल पूछना चाहिए था?", "question", "सवाल", "answer", "जवाब"],
]);

const investor = pack([
  ["iv1", 0, "Who is the person you are building for?", "आप किस व्यक्ति के लिए बना रहे हैं?", "person", "व्यक्ति", "need", "ज़रूरत"],
  ["iv2", 1, "What hurts them today?", "आज उन्हें क्या तकलीफ है?", "hurts", "तकलीफ", "today", "आज"],
  ["iv3", 2, "Why is now the right time?", "अभी सही समय क्यों है?", "now", "अभी", "because", "क्योंकि"],
  ["iv4", 0, "How does this make money?", "इससे पैसा कैसे आएगा?", "money", "पैसा", "pay", "भुगतान"],
  ["iv5", 1, "What have you already built?", "आप अभी तक क्या बना चुके हैं?", "built", "बनाया", "works", "चलता"],
  ["iv6", 2, "What did you learn this week?", "इस हफ़्ते आपने क्या सीखा?", "week", "हफ़्ता", "learned", "सीखा"],
  ["iv7", 0, "Who else solves this, and how are you different?", "यह और कौन हल करता है, और आप कैसे अलग हैं?", "different", "अलग", "they", "वे"],
  ["iv8", 1, "What is the risk that could stop you?", "कौन सा जोखिम आपको रोक सकता है?", "risk", "जोखिम", "plan", "योजना"],
  ["iv9", 2, "How will you spend the money?", "पैसा आप कैसे खर्च करेंगे?", "spend", "खर्च", "months", "महीने"],
  ["iv10", 0, "What skill is missing on your team?", "टीम में कौन सा कौशल नहीं है?", "team", "टीम", "missing", "नहीं"],
  ["iv11", 1, "Quote one user in their words.", "एक उपयोगकर्ता की बात उनके शब्दों में कहिए.", "user", "उपयोगकर्ता", "said", "कहा"],
  ["iv12", 2, "What is the next milestone?", "अगला पड़ाव क्या है?", "next", "अगला", "date", "तारीख"],
  ["iv13", 0, "Why are you the one to build this?", "इसे आप ही क्यों बनाएँ?", "because", "क्योंकि", "i did", "मैंने"],
  ["iv14", 1, "What will you refuse to build?", "आप क्या बनाने से मना करेंगे?", "refuse", "मना", "focus", "ध्यान"],
  ["iv15", 2, "What is hard for a copycat to copy?", "नकल करने वाले के लिए क्या मुश्किल है?", "copy", "नकल", "hard", "मुश्किल"],
  ["iv16", 0, "Which number do you watch every week?", "हर हफ़्ते आप कौन सा अंक देखते हैं?", "number", "अंक", "week", "हफ़्ता"],
  ["iv17", 1, "What if a large firm copies the idea?", "अगर कोई बड़ी संस्था नकल कर ले तो?", "firm", "संस्था", "response", "जवाब"],
  ["iv18", 2, "What exactly are you asking for?", "आप ठीक-ठीक क्या माँग रहे हैं?", "ask", "माँग", "amount", "राशि"],
  ["iv19", 0, "How did you find the first users?", "पहले उपयोगकर्ता आपने कैसे पाए?", "first", "पहले", "found", "पाए"],
  ["iv20", 1, "Tell me about a time you changed direction.", "एक बार बताइए जब आपने दिशा बदली.", "changed", "बदली", "because", "क्योंकि"],
  ["iv21", 2, "How will people hear about this?", "लोगों को इसके बारे में कैसे पता चलेगा?", "hear", "पता", "channel", "रास्ता"],
  ["iv22", 0, "What is one unit of value?", "मूल्य की एक इकाई क्या है?", "value", "मूल्य", "one", "एक"],
  ["iv23", 1, "What keeps you working on a hard day?", "कठिन दिन पर आपको क्या चलाता है?", "hard", "कठिन", "because", "क्योंकि"],
  ["iv24", 2, "Describe the first ten users.", "पहले दस उपयोगकर्ता कैसे हैं?", "ten", "दस", "they", "वे"],
  ["iv25", 0, "Why this market, not a neighbouring one?", "पड़ोसी बाज़ार नहीं, यह बाज़ार क्यों?", "market", "बाज़ार", "because", "क्योंकि"],
]);

const conference = pack([
  ["cf1", 0, "Say the talk in one sentence.", "बात को एक वाक्य में कहिए.", "sentence", "वाक्य", "point", "बात"],
  ["cf2", 1, "Why this audience, not another room?", "यह श्रोता क्यों, कोई और कमरा क्यों नहीं?", "audience", "श्रोता", "because", "क्योंकि"],
  ["cf3", 2, "What surprised you in the work?", "काम में आपको क्या चौंकाता है?", "surprised", "चौंक", "found", "मिला"],
  ["cf4", 0, "How did you do the work, in brief?", "काम आपने संक्षेप में कैसे किया?", "method", "तरीका", "steps", "कदम"],
  ["cf5", 1, "What is a real limitation?", "एक असली सीमा क्या है?", "limit", "सीमा", "because", "क्योंकि"],
  ["cf6", 2, "What should a listener do on Monday?", "श्रोता सोमवार को क्या करे?", "monday", "सोमवार", "do", "करे"],
  ["cf7", 0, "Which question can you not answer yet?", "किस सवाल का जवाब आपके पास अभी नहीं?", "question", "सवाल", "yet", "अभी"],
  ["cf8", 1, "What story opens the talk?", "बात की शुरुआत कौन सी कहानी है?", "story", "कहानी", "open", "शुरुआत"],
  ["cf9", 2, "Which number matters most?", "कौन सा अंक सबसे ज़रूरी है?", "number", "अंक", "because", "क्योंकि"],
  ["cf10", 0, "Who would disagree, and why?", "कौन असहमत होगा, और क्यों?", "disagree", "असहमत", "why", "क्यों"],
  ["cf11", 1, "What earlier work do you build on?", "आप किस पहले काम पर आगे बढ़ रहे हैं?", "earlier", "पहले", "builds", "आगे"],
  ["cf12", 2, "Tell me about a failure inside the project.", "परियोजना की एक असफलता बताइए.", "failure", "असफल", "learned", "सीखा"],
  ["cf13", 0, "What changes if you are right?", "अगर आप सही हैं तो क्या बदलता है?", "changes", "बदलता", "if", "अगर"],
  ["cf14", 1, "Define one term the room may not know.", "एक शब्द परिभाषित कीजिए जो कमरा न जानता हो.", "term", "शब्द", "means", "मतलब"],
  ["cf15", 2, "Which part would you cut if time ran out?", "समय कम हो तो आप कौन सा हिस्सा काटेंगे?", "cut", "काट", "keep", "रख"],
  ["cf16", 0, "How will you handle a hostile question?", "कठिन सवाल को आप कैसे संभालेंगे?", "hostile", "कठिन", "calm", "शांत"],
  ["cf17", 1, "What is the takeaway in one line?", "एक पंक्ति में निष्कर्ष क्या है?", "takeaway", "निष्कर्ष", "line", "पंक्ति"],
  ["cf18", 2, "What is new, and what is already known?", "क्या नया है, और क्या पहले से पता है?", "new", "नया", "known", "पता"],
  ["cf19", 0, "Give one example from the field.", "मैदान से एक उदाहरण दीजिए.", "example", "उदाहरण", "field", "मैदान"],
  ["cf20", 1, "What does it cost if you are wrong?", "गलत होने की कीमत क्या है?", "cost", "कीमत", "wrong", "गलत"],
  ["cf21", 2, "Who helped, and what did you do?", "किसने मदद की, और आपने क्या किया?", "helped", "मदद", "i did", "मैंने"],
  ["cf22", 0, "What is the next step after this talk?", "इस बात के बाद अगला कदम क्या है?", "next", "अगला", "step", "कदम"],
  ["cf23", 1, "What will you ask the chair?", "आप सत्र प्रमुख से क्या पूछेंगे?", "ask", "पूछ", "chair", "प्रमुख"],
  ["cf24", 2, "Why does this room need the talk today?", "इस कमरे को यह बात आज क्यों चाहिए?", "today", "आज", "need", "ज़रूरत"],
  ["cf25", 0, "Restate the title as a promise.", "शीर्षक को एक वादे की तरह फिर कहिए.", "promise", "वादा", "title", "शीर्षक"],
]);

placement[0].follow[0] = {
  key: placement[0].keys[0],
  en: "You mentioned a team. What did you do?",
  hi: "आपने टीम का ज़िक्र किया. आपने क्या किया?",
};

export const ROOMS: Room[] = [
  {
    id: "placement",
    en: "Placement HR panel",
    hi: "प्लेसमेंट एचआर पैनल",
    personas: [
      { name: "Asha Menon", role: "Senior HR partner", roleHi: "वरिष्ठ एचआर साथी", style: "warm" },
      { name: "Rohit Lal", role: "Hiring manager", roleHi: "भर्ती प्रबंधक", style: "neutral" },
      { name: "Kavita Rao", role: "Panel chair", roleHi: "पैनल अध्यक्ष", style: "tough" },
    ],
    questions: placement,
  },
  {
    id: "admission",
    en: "Admission board",
    hi: "प्रवेश बोर्ड",
    personas: [
      { name: "Prof. Nair", role: "Admissions board member", roleHi: "प्रवेश बोर्ड सदस्य", style: "warm" },
      { name: "Dr. Sen", role: "Faculty reviewer", roleHi: "संकाय समीक्षक", style: "neutral" },
      { name: "Ms. D'Souza", role: "Board chair", roleHi: "बोर्ड अध्यक्ष", style: "tough" },
    ],
    questions: admission,
  },
  {
    id: "civil",
    en: "Civil-services-style board",
    hi: "सिविल-सेवा शैली का बोर्ड",
    personas: [
      { name: "Member Gupta", role: "Board member", roleHi: "बोर्ड सदस्य", style: "warm" },
      { name: "Member Khan", role: "Board member", roleHi: "बोर्ड सदस्य", style: "neutral" },
      { name: "Chair Reddy", role: "Board chair", roleHi: "बोर्ड अध्यक्ष", style: "tough" },
    ],
    questions: civil,
  },
  {
    id: "investor",
    en: "Investor pitch Q&A",
    hi: "निवेशक पिच प्रश्नोत्तर",
    personas: [
      { name: "Anil Deshpande", role: "Seed investor", roleHi: "सीड निवेशक", style: "warm" },
      { name: "Meera Shah", role: "Angel investor", roleHi: "एंजेल निवेशक", style: "neutral" },
      { name: "Vikram Joshi", role: "Lead investor", roleHi: "मुख्य निवेशक", style: "tough" },
    ],
    questions: investor,
  },
  {
    id: "conference",
    en: "Conference Q&A",
    hi: "सम्मेलन प्रश्नोत्तर",
    personas: [
      { name: "Leela Krishnan", role: "Session chair", roleHi: "सत्र प्रमुख", style: "warm" },
      { name: "Arun Bose", role: "Audience member", roleHi: "श्रोता", style: "neutral" },
      { name: "Prof. Iyer", role: "Discussant", roleHi: "चर्चाकार", style: "tough" },
    ],
    questions: conference,
  },
];

export function roomById(id: string): Room {
  return ROOMS.find((room) => room.id === id) ?? ROOMS[0];
}

export function questionLimit(index: number): 60 | 90 {
  return index % 2 === 0 ? 60 : 90;
}
