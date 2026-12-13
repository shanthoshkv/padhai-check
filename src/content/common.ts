import type { Lang } from "../types";

// Small per-language common-word lists. A word outside the list counts as rare for difficulty.
// 500 would be enough; these starter lists cover everyday classroom words.
const EN = `a an the and or but if so to of in on at for with from by as is are was were be been being it this that these those i you he she we they me him her us them my your his its our their not no yes do did does done have has had can could will would should may about up down out over under again then there here when what who how which all some any many much more most other into than too very just only also now one two three four five cat sat dog ran mom has bag red home water school book flower tree sun rain milk rice bird fish boy girl friend teacher door hand food play read day night mother father house come go see look like want little big good new old time people year way day work part place back get make know take see come think say use find give tell work call try ask need feel become leave put mean keep let begin seem help talk turn start show hear play run move live believe bring happen write sit stand lose pay meet include continue set learn change lead understand watch follow stop create speak read grow open walk win offer remember love consider appear buy wait serve die send expect build stay fall cut reach kill remain suggest raise pass sell require report decide pull return explain carry break receive agree support hit produce eat cover catch draw choose fall cause point rest serve end create join teach spend speak`.split(/\s+/);

const HI = `माँ मां पापा घर पानी स्कूल किताब फूल राम बिल्ली सोई पिया आई है और का की के में से पर ने को भी यह वह एक दो तीन बच्चा बच्चे किसान सब्जी सब्ज़ी अनाज गाँव बाजार बाज़ार स्कूल से खेत हाथ दिन रात खाना दूध रोटी आम पेड़ सूरज बारिश नदी सड़क बस किताब कलम दोस्त अम्मा पिता भाई बहन नाम क्या कौन कहाँ कहां कैसे कब अच्छा छोटा बड़ा नया पुराना`.split(/\s+/);

const KN = `ಅಮ್ಮ ಅಪ್ಪ ಮನೆ ನೀರು ಶಾಲೆ ಪುಸ್ತಕ ಹೂವು ಬಂದರು ಕುಡಿದರು ಬೆಕ್ಕು ಮಲಗಿತು ರಾಮ ಮಗು ಮಕ್ಕಳು ರೈತ ತರಕಾರಿ ಅಕ್ಕಿ ಊರು ಮಾರುಕಟ್ಟೆ ಶಾಲೆಯಿಂದ ಗದ್ದೆ ಕೈ ದಿನ ರಾತ್ರಿ ಊಟ ಹಾಲು ಅನ್ನ ಮರ ಬಿಸಿಲು ಮಳೆ ನದಿ ರಸ್ತೆ ಬಸ್ಸು ಪೆನ್ನು ಗೆಳೆಯ ಹೆಸರು ಏನು ಯಾರು ಎಲ್ಲಿ ಹೇಗೆ ಯಾವಾಗ ಒಳ್ಳೆಯ ಚಿಕ್ಕ ದೊಡ್ಡ ಹೊಸ ಹಳೆಯ ಮತ್ತು ಆದರೆ ಇದು ಅದು ಒಂದು ಎರಡು ಮೂರು`.split(/\s+/);

const LISTS: Partial<Record<Lang, Set<string>>> = {
  en: new Set(EN),
  hi: new Set(HI),
  kn: new Set(KN),
};

export function isCommon(lang: Lang, word: string): boolean {
  const list = LISTS[lang];
  if (!list) return false;
  return list.has(word) || list.has(word.toLowerCase());
}
