import { describe, expect, it } from "vitest";
import type { Lang, Passage } from "../types";
import { estimateGrade } from "./difficulty";

function passage(lang: Lang, text: string): Passage {
  return { id: `${lang}-d`, lang, level: "story", title: "t", text };
}

const FIXTURES: Record<Lang, [string, string, string]> = {
  en: [
    "The cat sat on a mat. The dog ran home. Mom has a red bag.",
    "The village market opened before sunrise. Farmers brought grain, tools, and fresh vegetables from their fields. Children counted the coins and wrote the total in a notebook.",
    "Photosynthesis converts sunlight into chemical energy inside chloroplasts. Ecologists quantify biomass when they evaluate an ecosystem's resilience to prolonged drought and habitat fragmentation.",
  ],
  hi: [
    "माँ घर आई. राम पानी पिया. बिल्ली सोई.",
    "गाँव के बाज़ार में किसान सब्ज़ी और अनाज लाए. बच्चे स्कूल से लौटे और किताब में हिसाब लिखा.",
    "प्रकाशसंश्लेषण सूर्य के प्रकाश को रासायनिक ऊर्जा में बदलता है. पारिस्थितिकी विज्ञानी जैवभार मापकर यह आँकते हैं कि कोई पारितंत्र सूखे और आवास विखंडन को कितना सह पाता है.",
  ],
  kn: [
    "ಅಮ್ಮ ಮನೆ ಬಂದರು. ರಾಮ ನೀರು ಕುಡಿದರು. ಬೆಕ್ಕು ಮಲಗಿತು.",
    "ಊರಿನ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ರೈತರು ತರಕಾರಿ ಮತ್ತು ಅಕ್ಕಿ ತಂದರು. ಮಕ್ಕಳು ಶಾಲೆಯಿಂದ ಬಂದು ಪುಸ್ತಕದಲ್ಲಿ ಲೆಕ್ಕ ಬರೆದರು.",
    "ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ ಸೂರ್ಯನ ಬೆಳಕನ್ನು ರಾಸಾಯನಿಕ ಶಕ್ತಿಯನ್ನಾಗಿ ಪರಿವರ್ತಿಸುತ್ತದೆ. ಪರಿಸರವಿಜ್ಞಾನಿಗಳು ಜೀವರಾಶಿಯನ್ನು ಅಳೆದು, ಒಂದು ಪರಿಸರ ವ್ಯವಸ್ಥೆ ಬರಗಾಲ ಮತ್ತು ಆವಾಸ ವಿಭಜನೆಯನ್ನು ಎಷ್ಟು ತಡೆದುಕೊಳ್ಳುತ್ತದೆ ಎಂದು ಅಂದಾಜಿಸುತ್ತಾರೆ.",
  ],
  ta: [
    "அம்மா வீடு வந்தாள். ராம் தண்ணீர் குடித்தான்.",
    "ஊர் சந்தையில் விவசாயிகள் காய்கறி மற்றும் அரிசி கொண்டு வந்தனர். குழந்தைகள் பள்ளியிலிருந்து வந்து புத்தகத்தில் கணக்கு எழுதினர்.",
    "ஒளிச்சேர்க்கை சூரிய ஒளியை வேதியியல் ஆற்றலாக மாற்றுகிறது. சூழலியலாளர்கள் உயிர்த்திரளை அளந்து, ஒரு சூழல் அமைப்பு வறட்சியையும் வாழிடப் பிளவையும் எவ்வளவு தாங்குகிறது என்று மதிப்பிடுகிறார்கள்.",
  ],
  te: [
    "అమ్మ ఇంటికి వచ్చింది. రాము నీళ్లు తాగాడు.",
    "ఊరి సంతలో రైతులు కూరగాయలు మరియు బియ్యం తెచ్చారు. పిల్లలు పాఠశాల నుంచి వచ్చి పుస్తకంలో లెక్క రాశారు.",
    "కిరణజన్య సంయోగక్రియ సూర్యకాంతిని రసాయన శక్తిగా మారుస్తుంది. పర్యావరణ శాస్త్రవేత్తలు జీవద్రవ్యరాశిని కొలిచి, ఒక ఆవరణ వ్యవస్థ కరువును మరియు ఆవాస విభజనను ఎంత తట్టుకుంటుందో అంచనా వేస్తారు.",
  ],
  mr: [
    "आई घरी आली. रामने पाणी प्यायले. मांजर झोपली.",
    "गावाच्या बाजारात शेतकऱ्यांनी भाजी आणि तांदूळ आणला. मुले शाळेतून येऊन वहीत हिशोब लिहिला.",
    "प्रकाशसंश्लेषण सूर्यप्रकाशाला रासायनिक ऊर्जेत बदलते. परिसरशास्त्रज्ञ जैवभार मोजून एखादी परिसंस्था दुष्काळ आणि अधिवास विभाजन किती सहन करते हे अंदाजतात.",
  ],
};

describe("estimateGrade", () => {
  it("sorts a grade-1, grade-4 and grade-8 passage in every language", () => {
    for (const lang of Object.keys(FIXTURES) as Lang[]) {
      const [g1, g4, g8] = FIXTURES[lang].map((text) => estimateGrade(passage(lang, text)));
      expect(g1, lang).toBeLessThan(g4);
      expect(g4, lang).toBeLessThan(g8);
    }
  });
});
