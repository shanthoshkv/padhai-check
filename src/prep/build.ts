// NTSE is omitted. It has not been conducted since about 2021. https://ncert.nic.in
// JNVST Class 5 entry: mental ability, arithmetic, language. About 90s per language item. https://navodaya.gov.in
// NMMS Class 8 MAT + SAT. Karnataka timing is provisional, about 60s. https://sslc.karnataka.gov.in
// AISSEE Class 6 and 9. About 72s per item. https://exams.nta.ac.in/AISSEE/
// Karnataka scholarship practice is provisional, about 60s. Items below are original, not copied from papers.

import type { Lang } from "../types";
import type { PrepItem } from "./types";

export const EXAM_SECONDS: Record<string, number> = { jnvst: 90, nmms: 60, aissee: 72, kseat: 60 };

type L = "en" | "hi" | "kn";
type Row = { stem: string; options: string[]; answer: number; explanation: string };

const SKILLS = ["reading", "synonym", "analogy", "odd", "completion", "series", "coding", "verbal"] as const;

const CTX: Record<L, string[]> = {
  en: ["school story", "market story", "river story", "garden story", "train story"],
  hi: ["स्कूल वाली कहानी", "बाज़ार वाली कहानी", "नदी वाली कहानी", "बगीचे वाली कहानी", "रेल वाली कहानी"],
  kn: ["ಶಾಲೆಯ ಕಥೆ", "ಮಾರುಕಟ್ಟೆಯ ಕಥೆ", "ನದಿಯ ಕಥೆ", "ತೋಟದ ಕಥೆ", "ರೈಲಿನ ಕಥೆ"],
};

const SYN: Record<L, [string, string][]> = {
  en: [["ancient", "very old"], ["rapid", "very fast"], ["brief", "very short"], ["scarce", "hard to find"], ["assist", "to help"], ["annual", "once a year"], ["fragile", "easy to break"], ["locate", "to find"]],
  hi: [["प्राचीन", "बहुत पुराना"], ["तीव्र", "बहुत तेज़"], ["संक्षिप्त", "बहुत छोटा"], ["दुर्लभ", "मिलना कठिन"], ["सहायता", "मदद करना"], ["वार्षिक", "साल में एक बार"], ["नाज़ुक", "आसानी से टूटना"], ["खोजना", "ढूँढना"]],
  kn: [["ಪ್ರಾಚೀನ", "ತುಂಬಾ ಹಳೆಯ"], ["ತೀವ್ರ", "ತುಂಬಾ ವೇಗ"], ["ಸಂಕ್ಷಿಪ್ತ", "ತುಂಬಾ ಚಿಕ್ಕ"], ["ಅಪರೂಪ", "ಸಿಗುವುದು ಕಷ್ಟ"], ["ಸಹಾಯ", "ನೆರವು"], ["ವಾರ್ಷಿಕ", "ವರ್ಷಕ್ಕೊಮ್ಮೆ"], ["ಸೂಕ್ಷ್ಮ", "ಸುಲಭವಾಗಿ ಒಡೆಯುವುದು"], ["ಹುಡುಕು", "ಕಂಡುಹಿಡಿಯುವುದು"]],
};

const OPP: Record<L, [string, string][]> = {
  en: [["day", "night"], ["hot", "cold"], ["up", "down"], ["teacher", "student"], ["seed", "tree"], ["question", "answer"], ["full", "empty"], ["early", "late"]],
  hi: [["दिन", "रात"], ["गरम", "ठंडा"], ["ऊपर", "नीचे"], ["शिक्षक", "विद्यार्थी"], ["बीज", "पेड़"], ["सवाल", "जवाब"], ["भरा", "खाली"], ["जल्दी", "देर"]],
  kn: [["ಹಗಲು", "ರಾತ್ರಿ"], ["ಬಿಸಿ", "ತಂಪು"], ["ಮೇಲೆ", "ಕೆಳಗೆ"], ["ಶಿಕ್ಷಕ", "ವಿದ್ಯಾರ್ಥಿ"], ["ಬೀಜ", "ಮರ"], ["ಪ್ರಶ್ನೆ", "ಉತ್ತರ"], ["ತುಂಬಿದ", "ಖಾಲಿ"], ["ಬೇಗ", "ತಡ"]],
};

const ODD: Record<L, Row[]> = {
  en: [
    { stem: "Which one does not belong?", options: ["apple", "mango", "banana", "bus"], answer: 3, explanation: "A bus is not a fruit." },
    { stem: "Which one does not belong?", options: ["river", "lake", "well", "chalk"], answer: 3, explanation: "Chalk is not water." },
    { stem: "Which one does not belong?", options: ["pen", "pencil", "book", "chalk"], answer: 2, explanation: "A book is read. The others write." },
    { stem: "Which one does not belong?", options: ["Monday", "Tuesday", "market", "Friday"], answer: 2, explanation: "Market is not a weekday." },
  ],
  hi: [
    { stem: "कौन सा शब्द इस समूह में नहीं आता?", options: ["सेब", "आम", "केला", "बस"], answer: 3, explanation: "बस फल नहीं है." },
    { stem: "कौन सा शब्द इस समूह में नहीं आता?", options: ["नदी", "झील", "कुआँ", "चॉक"], answer: 3, explanation: "चॉक पानी नहीं है." },
    { stem: "कौन सा शब्द इस समूह में नहीं आता?", options: ["कलम", "पेंसिल", "किताब", "चॉक"], answer: 2, explanation: "किताब पढ़ते हैं. बाकी से लिखते हैं." },
    { stem: "कौन सा शब्द इस समूह में नहीं आता?", options: ["सोमवार", "मंगलवार", "बाज़ार", "शुक्रवार"], answer: 2, explanation: "बाज़ार वार नहीं है." },
  ],
  kn: [
    { stem: "ಯಾವುದು ಈ ಗುಂಪಿಗೆ ಸೇರುವುದಿಲ್ಲ?", options: ["ಸೇಬು", "ಮಾವು", "ಬಾಳೆ", "ಬಸ್ಸು"], answer: 3, explanation: "ಬಸ್ಸು ಹಣ್ಣಲ್ಲ." },
    { stem: "ಯಾವುದು ಈ ಗುಂಪಿಗೆ ಸೇರುವುದಿಲ್ಲ?", options: ["ನದಿ", "ಸರೋವರ", "ಬಾವಿ", "ಚಾಕ್"], answer: 3, explanation: "ಚಾಕ್ ನೀರಲ್ಲ." },
    { stem: "ಯಾವುದು ಈ ಗುಂಪಿಗೆ ಸೇರುವುದಿಲ್ಲ?", options: ["ಪೆನ್", "ಪೆನ್ಸಿಲ್", "ಪುಸ್ತಕ", "ಚಾಕ್"], answer: 2, explanation: "ಪುಸ್ತಕ ಓದುತ್ತಾರೆ. ಉಳಿದವು ಬರೆಯಲು." },
    { stem: "ಯಾವುದು ಈ ಗುಂಪಿಗೆ ಸೇರುವುದಿಲ್ಲ?", options: ["ಸೋಮವಾರ", "ಮಂಗಳವಾರ", "ಮಾರುಕಟ್ಟೆ", "ಶುಕ್ರವಾರ"], answer: 2, explanation: "ಮಾರುಕಟ್ಟೆ ವಾರದ ದಿನವಲ್ಲ." },
  ],
};

const READ: Record<L, Row[]> = {
  en: [
    { stem: "Meera planted a sapling by the well. By summer the sapling gave shade. What did the sapling give?", options: ["shade", "coins", "milk", "a bus"], answer: 0, explanation: "The text says the sapling gave shade." },
    { stem: "The class kept a chart of rainy days. June had the most marks. Which month was the wettest?", options: ["June", "March", "May", "January"], answer: 0, explanation: "The most marks were in June." },
    { stem: "Arun carried two buckets from the pump. One was for the plants. What were the buckets for?", options: ["water", "books", "shoes", "letters"], answer: 0, explanation: "Buckets from a pump carry water." },
    { stem: "The map showed the river north of the school. Where was the river?", options: ["north of the school", "inside the well", "on the moon", "under the desk"], answer: 0, explanation: "The map placed the river north of the school." },
  ],
  hi: [
    { stem: "मीरा ने कुएँ के पास एक पौधा लगाया. गर्मी में पौधे ने छाया दी. पौधे ने क्या दिया?", options: ["छाया", "सिक्के", "दूध", "बस"], answer: 0, explanation: "पाठ कहता है कि पौधे ने छाया दी." },
    { stem: "कक्षा ने बारिश के दिनों का चार्ट रखा. जून में सबसे ज़्यादा निशान थे. सबसे गीला महीना कौन सा था?", options: ["जून", "मार्च", "मई", "जनवरी"], answer: 0, explanation: "सबसे ज़्यादा निशान जून में थे." },
    { stem: "अरुण पंप से दो बाल्टियाँ लाया. एक पौधों के लिए थी. बाल्टियों में क्या था?", options: ["पानी", "किताबें", "जूते", "चिट्ठियाँ"], answer: 0, explanation: "पंप से आई बाल्टी में पानी होता है." },
    { stem: "नक्शे में नदी स्कूल के उत्तर में थी. नदी कहाँ थी?", options: ["स्कूल के उत्तर में", "कुएँ के अंदर", "चाँद पर", "मेज़ के नीचे"], answer: 0, explanation: "नक्शा नदी को स्कूल के उत्तर में दिखाता है." },
  ],
  kn: [
    { stem: "ಮೀರಾ ಬಾವಿಯ ಬಳಿ ಒಂದು ಗಿಡ ನೆಟ್ಟಳು. ಬೇಸಿಗೆಯಲ್ಲಿ ಗಿಡ ನೆರಳು ಕೊಟ್ಟಿತು. ಗಿಡ ಏನು ಕೊಟ್ಟಿತು?", options: ["ನೆರಳು", "ನಾಣ್ಯ", "ಹಾಲು", "ಬಸ್ಸು"], answer: 0, explanation: "ಪಾಠ ಗಿಡ ನೆರಳು ಕೊಟ್ಟಿತು ಎನ್ನುತ್ತದೆ." },
    { stem: "ತರಗತಿ ಮಳೆ ದಿನಗಳ ಚಾರ್ಟ್ ಇಟ್ಟಿತು. ಜೂನ್‌ನಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಗುರುತು. ಅತಿ ಒದ್ದೆ ತಿಂಗಳು ಯಾವುದು?", options: ["ಜೂನ್", "ಮಾರ್ಚ್", "ಮೇ", "ಜನವರಿ"], answer: 0, explanation: "ಅತಿ ಹೆಚ್ಚು ಗುರುತು ಜೂನ್‌ನಲ್ಲಿ." },
    { stem: "ಅರುಣ್ ಪಂಪಿನಿಂದ ಎರಡು ಬಕೆಟ್ ತಂದ. ಒಂದು ಗಿಡಗಳಿಗೆ. ಬಕೆಟ್‌ನಲ್ಲಿ ಏನಿತ್ತು?", options: ["ನೀರು", "ಪುಸ್ತಕ", "ಶೂ", "ಪತ್ರ"], answer: 0, explanation: "ಪಂಪಿನ ಬಕೆಟ್ ನೀರು ತರುತ್ತದೆ." },
    { stem: "ನಕ್ಷೆಯಲ್ಲಿ ನದಿ ಶಾಲೆಯ ಉತ್ತರದಲ್ಲಿತ್ತು. ನದಿ ಎಲ್ಲಿತ್ತು?", options: ["ಶಾಲೆಯ ಉತ್ತರ", "ಬಾವಿಯ ಒಳಗೆ", "ಚಂದ್ರನ ಮೇಲೆ", "ಮೇಜಿನ ಕೆಳಗೆ"], answer: 0, explanation: "ನಕ್ಷೆ ನದಿಯನ್ನು ಶಾಲೆಯ ಉತ್ತರದಲ್ಲಿ ಇಡುತ್ತದೆ." },
  ],
};

const FILL: Record<L, Row[]> = {
  en: [
    { stem: "Please _____ the door when you leave.", options: ["shut", "eat", "swim", "fly"], answer: 0, explanation: "You shut a door." },
    { stem: "A plant needs water and _____.", options: ["light", "chalk", "a ticket", "a drum"], answer: 0, explanation: "Plants need light." },
    { stem: "We read a story _____ the bell.", options: ["before", "under the sea", "without words", "inside a stone"], answer: 0, explanation: "Before tells when." },
    { stem: "The opposite of early is _____.", options: ["late", "green", "round", "loud"], answer: 0, explanation: "Late is the opposite of early." },
  ],
  hi: [
    { stem: "जाते समय दरवाज़ा _____ दीजिए.", options: ["बंद", "खा", "तैर", "उड़"], answer: 0, explanation: "दरवाज़ा बंद करते हैं." },
    { stem: "पौधे को पानी और _____ चाहिए.", options: ["रोशनी", "चॉक", "टिकट", "ढोल"], answer: 0, explanation: "पौधे को रोशनी चाहिए." },
    { stem: "हमने घंटी से _____ कहानी पढ़ी.", options: ["पहले", "समुद्र के नीचे", "बिना शब्द", "पत्थर के अंदर"], answer: 0, explanation: "पहले समय बताता है." },
    { stem: "जल्दी का उलटा _____ है.", options: ["देर", "हरा", "गोल", "ऊँचा"], answer: 0, explanation: "देर, जल्दी का उलटा है." },
  ],
  kn: [
    { stem: "ಹೋಗುವಾಗ ಬಾಗಿಲು _____ ಮಾಡಿ.", options: ["ಮುಚ್ಚಿ", "ತಿನ್ನಿ", "ಈಜಿ", "ಹಾರಿ"], answer: 0, explanation: "ಬಾಗಿಲನ್ನು ಮುಚ್ಚುತ್ತಾರೆ." },
    { stem: "ಗಿಡಕ್ಕೆ ನೀರು ಮತ್ತು _____ ಬೇಕು.", options: ["ಬೆಳಕು", "ಚಾಕ್", "ಟಿಕೆಟ್", "ಡೋಲು"], answer: 0, explanation: "ಗಿಡಕ್ಕೆ ಬೆಳಕು ಬೇಕು." },
    { stem: "ನಾವು ಗಂಟೆಗಿಂತ _____ ಕಥೆ ಓದಿದೆವು.", options: ["ಮೊದಲು", "ಸಮುದ್ರದ ಕೆಳಗೆ", "ಪದವಿಲ್ಲದೆ", "ಕಲ್ಲಿನ ಒಳಗೆ"], answer: 0, explanation: "ಮೊದಲು ಸಮಯ ಹೇಳುತ್ತದೆ." },
    { stem: "ಬೇಗ ಎಂಬುದರ ವಿರುದ್ಧ _____.", options: ["ತಡ", "ಹಸಿರು", "ದುಂಡು", "ಜೋರು"], answer: 0, explanation: "ತಡ ಎಂಬುದು ಬೇಗನ ವಿರುದ್ಧ." },
  ],
};

const SERIES: Record<L, Row[]> = {
  en: [
    { stem: "AB, CD, EF, ?", options: ["GH", "HI", "FG", "ZZ"], answer: 0, explanation: "Each pair jumps two letters." },
    { stem: "2, 4, 8, 16, ?", options: ["32", "18", "20", "24"], answer: 0, explanation: "Each number doubles." },
    { stem: "AZ, BY, CX, ?", options: ["DW", "DU", "EV", "AA"], answer: 0, explanation: "The first letter goes forward and the second goes back." },
    { stem: "Monday, Wednesday, Friday, ?", options: ["Sunday", "Tuesday", "Thursday", "Saturday"], answer: 0, explanation: "The days skip one each time." },
  ],
  hi: [
    { stem: "क, ख, ग, ?", options: ["घ", "च", "ज्ञ", "क्ष"], answer: 0, explanation: "वर्णमाला का अगला अक्षर घ है." },
    { stem: "2, 4, 8, 16, ?", options: ["32", "18", "20", "24"], answer: 0, explanation: "हर संख्या दोगुनी होती है." },
    { stem: "सोम, बुध, शुक्र, ?", options: ["रवि", "मंगल", "गुरु", "शनि"], answer: 0, explanation: "हर बार एक दिन छूटता है." },
    { stem: "1, 3, 5, 7, ?", options: ["9", "8", "10", "11"], answer: 0, explanation: "विषम संख्याएँ दो-दो बढ़ती हैं." },
  ],
  kn: [
    { stem: "ಅ, ಆ, ಇ, ?", options: ["ಈ", "ಉ", "ಋ", "ಐ"], answer: 0, explanation: "ಮುಂದಿನ ಸ್ವರ ಈ." },
    { stem: "2, 4, 8, 16, ?", options: ["32", "18", "20", "24"], answer: 0, explanation: "ಪ್ರತಿ ಸಂಖ್ಯೆ ದ್ವಿಗುಣ." },
    { stem: "ಸೋಮ, ಬುಧ, ಶುಕ್ರ, ?", options: ["ಭಾನು", "ಮಂಗಳ", "ಗುರು", "ಶನಿ"], answer: 0, explanation: "ಪ್ರತಿ ಬಾರಿ ಒಂದು ದಿನ ಬಿಡುತ್ತದೆ." },
    { stem: "1, 3, 5, 7, ?", options: ["9", "8", "10", "11"], answer: 0, explanation: "ಬೆಸ ಸಂಖ್ಯೆಗಳು ಎರಡರಷ್ಟು ಏರುತ್ತವೆ." },
  ],
};

const CODE: Record<L, Row[]> = {
  en: [
    { stem: "If CAT is written as DBU, how is DOG written?", options: ["EPH", "CPF", "FOH", "CAT"], answer: 0, explanation: "Each letter moves one step forward." },
    { stem: "If SUN is written as TVO, how is MAP written?", options: ["NBQ", "NZO", "LBO", "PA M"], answer: 0, explanation: "Each letter moves one step forward." },
    { stem: "If RED is written as QDC, how is BLUE written?", options: ["AKTD", "CMVF", "RED", "ALUE"], answer: 0, explanation: "Each letter moves one step back." },
    { stem: "If PEN is 16-5-14, what is the first number of CAT?", options: ["3", "20", "1", "14"], answer: 0, explanation: "C is the 3rd letter." },
  ],
  hi: [
    { stem: "अगर कलम का कोड क+1 है, तो अगला अक्षर क्या होगा?", options: ["ख", "ग", "घ", "च"], answer: 0, explanation: "क के बाद ख आता है." },
    { stem: "अगर हर अक्षर एक कदम आगे बढ़े, तो म क्या बनेगा?", options: ["य", "ल", "न", "र"], answer: 0, explanation: "म के बाद य आता है." },
    { stem: "अगर हर अक्षर एक कदम पीछे जाए, तो ख क्या बनेगा?", options: ["क", "ग", "घ", "च"], answer: 0, explanation: "ख से एक कदम पीछे क है." },
    { stem: "अगर अ = 1, तो अ का स्थान क्या है?", options: ["1", "2", "5", "8"], answer: 0, explanation: "अ को 1 कहा गया है." },
  ],
  kn: [
    { stem: "ಪ್ರತಿ ಅಕ್ಷರ ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ ಹೋದರೆ ಅ ಏನಾಗುತ್ತದೆ?", options: ["ಆ", "ಇ", "ಈ", "ಉ"], answer: 0, explanation: "ಅ ನಂತರ ಆ." },
    { stem: "ಪ್ರತಿ ಅಕ್ಷರ ಒಂದು ಹೆಜ್ಜೆ ಹಿಂದೆ ಹೋದರೆ ಆ ಏನಾಗುತ್ತದೆ?", options: ["ಅ", "ಇ", "ಈ", "ಉ"], answer: 0, explanation: "ಆ ಗೆ ಒಂದು ಹೆಜ್ಜೆ ಹಿಂದೆ ಅ." },
    { stem: "ಕ ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ ಏನು?", options: ["ಖ", "ಗ", "ಘ", "ಚ"], answer: 0, explanation: "ಕ ನಂತರ ಖ." },
    { stem: "ಖ ಒಂದು ಹೆಜ್ಜೆ ಹಿಂದೆ ಏನು?", options: ["ಕ", "ಗ", "ಘ", "ಚ"], answer: 0, explanation: "ಖ ಗೆ ಹಿಂದೆ ಕ." },
  ],
};

const VERBAL: Record<L, Row[]> = {
  en: [
    { stem: "All sparrows are birds. This is a sparrow. So it is a _____.", options: ["bird", "fish", "stone", "bus"], answer: 0, explanation: "A sparrow is a bird." },
    { stem: "Some pencils are blue. This pencil is blue. We can say _____.", options: ["it is blue", "every pencil is blue", "it is a bird", "it is a river"], answer: 0, explanation: "We only know this pencil is blue." },
    { stem: "Ravi is taller than Meera. Meera is taller than Ajay. Who is the tallest?", options: ["Ravi", "Meera", "Ajay", "nobody"], answer: 0, explanation: "Ravi is taller than both." },
    { stem: "If it rains, the ground is wet. The ground is not wet. So _____.", options: ["it did not rain", "it must be night", "the well is full", "school is shut"], answer: 0, explanation: "If rain makes the ground wet, a dry ground means no rain." },
  ],
  hi: [
    { stem: "सभी गौरैया चिड़ियाँ हैं. यह एक गौरैया है. तो यह _____ है.", options: ["चिड़िया", "मछली", "पत्थर", "बस"], answer: 0, explanation: "गौरैया चिड़िया है." },
    { stem: "कुछ पेंसिलें नीली हैं. यह पेंसिल नीली है. हम कह सकते हैं _____.", options: ["यह नीली है", "हर पेंसिल नीली है", "यह चिड़िया है", "यह नदी है"], answer: 0, explanation: "इतनी ही बात पक्की है कि यह नीली है." },
    { stem: "रवि मीरा से लंबा है. मीरा अजय से लंबी है. सबसे लंबा कौन है?", options: ["रवि", "मीरा", "अजय", "कोई नहीं"], answer: 0, explanation: "रवि दोनों से लंबा है." },
    { stem: "बारिश हो तो ज़मीन गीली है. ज़मीन गीली नहीं है. तो _____.", options: ["बारिश नहीं हुई", "रात ही है", "कुआँ भरा है", "स्कूल बंद है"], answer: 0, explanation: "गीली ज़मीन न हो तो बारिश नहीं हुई." },
  ],
  kn: [
    { stem: "ಎಲ್ಲ ಗುಬ್ಬಚ್ಚಿಗಳು ಪಕ್ಷಿಗಳು. ಇದು ಗುಬ್ಬಚ್ಚಿ. ಆದ್ದರಿಂದ ಇದು _____.", options: ["ಪಕ್ಷಿ", "ಮೀನು", "ಕಲ್ಲು", "ಬಸ್ಸು"], answer: 0, explanation: "ಗುಬ್ಬಚ್ಚಿ ಪಕ್ಷಿ." },
    { stem: "ಕೆಲವು ಪೆನ್ಸಿಲ್ ನೀಲಿ. ಈ ಪೆನ್ಸಿಲ್ ನೀಲಿ. ನಾವು ಹೇಳಬಹುದು _____.", options: ["ಇದು ನೀಲಿ", "ಎಲ್ಲಾ ಪೆನ್ಸಿಲ್ ನೀಲಿ", "ಇದು ಪಕ್ಷಿ", "ಇದು ನದಿ"], answer: 0, explanation: "ಈ ಪೆನ್ಸಿಲ್ ನೀಲಿ ಎಂಬುದಷ್ಟೇ ಖಚಿತ." },
    { stem: "ರವಿ ಮೀರಾಗಿಂತ ಎತ್ತರ. ಮೀರಾ ಅಜಯ್‌ಗಿಂತ ಎತ್ತರ. ಅತಿ ಎತ್ತರ ಯಾರು?", options: ["ರವಿ", "ಮೀರಾ", "ಅಜಯ್", "ಯಾರೂ ಅಲ್ಲ"], answer: 0, explanation: "ರವಿ ಇಬ್ಬರಿಗಿಂತ ಎತ್ತರ." },
    { stem: "ಮಳೆ ಬಂದರೆ ನೆಲ ಒದ್ದೆ. ನೆಲ ಒದ್ದೆ ಅಲ್ಲ. ಆದ್ದರಿಂದ _____.", options: ["ಮಳೆ ಬಂದಿಲ್ಲ", "ರಾತ್ರಿ", "ಬಾವಿ ತುಂಬಿದೆ", "ಶಾಲೆ ಮುಚ್ಚಿದೆ"], answer: 0, explanation: "ನೆಲ ಒಣವಾಗಿದ್ದರೆ ಮಳೆ ಬಂದಿಲ್ಲ." },
  ],
};

function rot(options: string[], answer: number, turn: number): { options: string[]; answer: number } {
  const n = options.length;
  const k = ((turn % n) + n) % n;
  return { options: options.map((_, index) => options[(index + k) % n]), answer: (answer - k + n) % n };
}

function tag(lang: L, stem: string, n: number): string {
  return `${stem} (${CTX[lang][n % CTX[lang].length]})`;
}

function rowFor(lang: L, skill: (typeof SKILLS)[number], n: number): Row {
  if (skill === "synonym") {
    const pairs = SYN[lang];
    const [word, meaning] = pairs[n % pairs.length];
    const options = [0, 1, 2, 3].map((step) => pairs[(n + step) % pairs.length][1]);
    const stem = lang === "en" ? `Which word means the same as "${word}"?` : lang === "hi" ? `"${word}" का समान अर्थ कौन सा है?` : `"${word}" ಎಂಬುದರ ಸಮಾನ ಅರ್ಥ ಯಾವುದು?`;
    const explanation = lang === "en" ? `${word} means ${meaning}.` : lang === "hi" ? `${word} का अर्थ ${meaning} है.` : `${word} ಎಂದರೆ ${meaning}.`;
    return { stem, options, answer: 0, explanation };
  }
  if (skill === "analogy") {
    const pairs = OPP[lang];
    const [a, b] = pairs[n % pairs.length];
    const [c, d] = pairs[(n + 1) % pairs.length];
    const options = [d, pairs[(n + 2) % pairs.length][1], pairs[(n + 3) % pairs.length][1], a];
    const stem = lang === "en" ? `${a} is to ${b} as ${c} is to ?` : lang === "hi" ? `${a} का ${b} से वैसा संबंध है जैसा ${c} का ? से` : `${a} : ${b} :: ${c} : ?`;
    const explanation = lang === "en" ? `${c} pairs with ${d}, like ${a} with ${b}.` : lang === "hi" ? `${c} का जोड़ा ${d} है.` : `${c} ಜೋಡಿ ${d}.`;
    return { stem, options, answer: 0, explanation };
  }
  const table = { reading: READ, odd: ODD, completion: FILL, series: SERIES, coding: CODE, verbal: VERBAL }[skill];
  return table[lang][n % table[lang].length];
}

export function buildItems(exam: string, lang: Lang, salt: number): PrepItem[] {
  const L = (lang === "hi" || lang === "kn" ? lang : "en") as L;
  return Array.from({ length: 40 }, (_, index) => {
    const skill = SKILLS[index % SKILLS.length];
    const n = index + salt * 5;
    const made = rowFor(L, skill, n);
    const turned = rot(made.options, made.answer, n);
    const grade = exam === "jnvst" ? 5 : exam === "aissee" ? (index % 2 ? 9 : 6) : exam === "nmms" ? 8 : 7;
    const section = skill === "reading" || skill === "synonym" || skill === "analogy" || skill === "completion" ? "language" : "mental";
    return {
      id: `${exam}-${lang}-${String(index).padStart(2, "0")}`,
      exam,
      section,
      skill,
      grade,
      lang,
      stem: tag(L, made.stem, n),
      options: turned.options,
      answer: turned.answer,
      explanation: made.explanation,
    };
  });
}
