import type { Level, Passage, Question } from "./types";

/** Original short stories, one per ASER level per language. Same shape as Passage plus a picture prompt and an answer. */
export interface Story extends Passage {
  pic: string;
  answer: string;
  questions: Question[];
}

const s = (lang: Story["lang"], level: Level, title: string, pic: string, text: string, prompt: string, answer: string): Story => ({
  id: `story-${lang}-${level}`,
  lang,
  level,
  title,
  pic,
  text,
  answer,
  questions: [{ prompt, keywords: [answer.replace(/[.।]$/, "")] }],
});

export const STORIES: Story[] = [
  s("kn", "words", "ಹಣ್ಣು", "🍌", "ಮನೆ ಹಣ್ಣು ನೀರು ಹೂವು ಮರ ಕಲ್ಲು ದೋಣಿ ಗಿಡ", "ಇವುಗಳಲ್ಲಿ ಯಾವುದು ತಿನ್ನುವ ವಸ್ತು?", "ಹಣ್ಣು"),
  s("kn", "sentences", "ಅಮ್ಮನ ಅಡುಗೆ", "🍚", "ಅಮ್ಮ ಅಡುಗೆ ಮಾಡುತ್ತಾರೆ. ನಾನು ಅಮ್ಮನಿಗೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಾವು ಒಟ್ಟಿಗೆ ಊಟ ಮಾಡುತ್ತೇವೆ.", "ಅಮ್ಮ ಏನು ಮಾಡುತ್ತಾರೆ?", "ಅಡುಗೆ ಮಾಡುತ್ತಾರೆ"),
  s("kn", "paragraph", "ಮಾವಿನ ಮರ", "🥭", "ನಮ್ಮ ಶಾಲೆಯ ಹತ್ತಿರ ಒಂದು ದೊಡ್ಡ ಮಾವಿನ ಮರ ಇದೆ. ಬೇಸಿಗೆಯಲ್ಲಿ ಅದರಲ್ಲಿ ಬಹಳ ಮಾವಿನ ಹಣ್ಣುಗಳು ಬಿಡುತ್ತವೆ. ಊಟದ ಸಮಯದಲ್ಲಿ ನಾವು ಮರದ ನೆರಳಿನಲ್ಲಿ ಕುಳಿತುಕೊಳ್ಳುತ್ತೇವೆ. ಹಕ್ಕಿಗಳ ಹಾಡು ಕೇಳಲು ಚೆನ್ನಾಗಿರುತ್ತದೆ.", "ಶಾಲೆಯ ಹತ್ತಿರ ಯಾವ ಮರ ಇದೆ?", "ಮಾವಿನ ಮರ"),
  s("kn", "story", "ರಾಧಾ ಮತ್ತು ನಾಯಿಮರಿ", "🐶", "ರಾಧಾ ಹಳ್ಳಿಯ ಶಾಲೆಗೆ ಪ್ರತಿದಿನ ನಡೆದುಕೊಂಡು ಹೋಗುತ್ತಿದ್ದಳು. ಒಂದು ದಿನ ದಾರಿಯಲ್ಲಿ ಒಂದು ಪುಟ್ಟ ನಾಯಿಮರಿ ಅಳುತ್ತಿತ್ತು. ಅದರ ಕಾಲಿಗೆ ಮುಳ್ಳು ಚುಚ್ಚಿತ್ತು. ರಾಧಾ ನಿಧಾನವಾಗಿ ಮುಳ್ಳನ್ನು ತೆಗೆದಳು. ನಾಯಿಮರಿ ಬಾಲ ಅಲ್ಲಾಡಿಸಿತು. ಅಂದಿನಿಂದ ಅದು ರಾಧಾಳ ಜೊತೆ ಶಾಲೆಯವರೆಗೆ ಬರುತ್ತಿತ್ತು.", "ನಾಯಿಮರಿಯ ಕಾಲಿಗೆ ಏನು ಚುಚ್ಚಿತ್ತು?", "ಮುಳ್ಳು"),
  s("hi", "words", "आम", "🥭", "आम घर जल कमल पत्ता नाव फल मटका", "इनमें से कौन सा फल है?", "आम"),
  s("hi", "sentences", "रानी की गाय", "🐄", "रानी के पास एक गाय है। गाय दूध देती है। रानी रोज़ गाय को पानी पिलाती है।", "गाय क्या देती है?", "दूध"),
  s("hi", "paragraph", "स्कूल का मेला", "🎨", "आज स्कूल में मेला लगा था। बच्चों ने रंगोली बनाई और गीत गाए। राजू ने लाल और पीले रंग से सुंदर फूल बनाया। टीचर जी ने उसे शाबाशी दी।", "राजू ने किन रंगों से फूल बनाया?", "लाल और पीले"),
  s("hi", "story", "गोलू की गाजर", "🐇", "गोलू खरगोश को गाजर बहुत पसंद थी। एक दिन खेत में गाजर नहीं मिली। वह उदास बैठ गया। दादी माँ ने कहा, चलो, मिलकर बीज बोते हैं। दोनों ने बीज बोए और रोज़ पानी दिया। कुछ हफ़्तों बाद हरे पत्ते निकले। गोलू ने ताज़ी गाजर खाई और बोला, मेहनत का फल मीठा होता है।", "गोलू को खेत में क्या नहीं मिला?", "गाजर"),
  s("en", "words", "Cup and hen", "🐔", "sun hen pot cup bus red big hat", "Which word is something you drink from?", "cup"),
  s("en", "sentences", "Ravi's kite", "🪁", "Ravi has a red kite. The wind is strong. The kite goes up in the sky. Ravi runs and laughs.", "What colour is Ravi's kite?", "red"),
  s("en", "paragraph", "Water for the house", "🏺", "Meena lives in a small village near a river. Every morning she walks to the well with her grandmother. They fill two pots with water. On the way back Meena sings a song, and the birds sing with her.", "Who goes to the well with Meena?", "her grandmother"),
  s("en", "story", "Chotu in the rain", "🐦", "Chotu the sparrow built a nest in the mango tree. One day the rain came and the wind shook the tree. Chotu was afraid. A big crow said, Come into my hole, little friend. Chotu stayed there until the rain stopped. The next day he brought a sweet berry for the crow and said, Thank you for helping me.", "Who helped Chotu in the rain?", "the crow"),
];

/** Story at the child's ASER level (letters count as words); falls back to the first story of that language. */
export function storyFor(lang: Story["lang"], level: Level | undefined): Story {
  const lv = !level || level === "letters" ? "words" : level;
  const mine = STORIES.filter((x) => x.lang === lang);
  return mine.find((x) => x.level === lv) ?? mine[0];
}
