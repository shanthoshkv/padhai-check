export type SpeakKind = "picture" | "retell" | "show" | "role" | "jam" | "debate";

export interface SpeakLine {
  en: string;
  hi: string;
  kn: string;
}

export interface SpeakPrompt {
  id: string;
  kind: SpeakKind;
  lo: number;
  hi: number;
  sec: number;
  text: SpeakLine;
  keys: string[];
  targets: string[];
  lines: SpeakLine[];
  picture?: "sun" | "market" | "school" | "rain" | "bus";
}

const line = (en: string, hi: string, kn: string): SpeakLine => ({ en, hi, kn });

function prompt(id: string, kind: SpeakKind, lo: number, hi: number, sec: number, text: SpeakLine, extra?: Partial<SpeakPrompt>): SpeakPrompt {
  return { id, kind, lo, hi, sec, text, keys: [], targets: [], lines: [], ...extra };
}

export const SPEAK: SpeakPrompt[] = [
  prompt("pic-sun", "picture", 1, 2, 30, line("What do you see in the sun picture?", "धूप वाले चित्र में क्या दिखता है?", "ಬಿಸಿಲಿನ ಚಿತ್ರದಲ್ಲಿ ಏನು ಕಾಣುತ್ತದೆ?"), { picture: "sun", keys: ["sun", "धूप", "ಬಿಸಿಲು"] }),
  prompt("pic-market", "picture", 1, 2, 30, line("What do you see at the market?", "बाज़ार में क्या दिखता है?", "ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಏನು ಕಾಣುತ್ತದೆ?"), { picture: "market", keys: ["market", "बाज़ार", "ಮಾರುಕಟ್ಟೆ"] }),
  prompt("pic-school", "picture", 1, 2, 30, line("What do you see at school?", "स्कूल में क्या दिखता है?", "ಶಾಲೆಯಲ್ಲಿ ಏನು ಕಾಣುತ್ತದೆ?"), { picture: "school", keys: ["school", "स्कूल", "ಶಾಲೆ"] }),
  prompt("pic-rain", "picture", 1, 2, 30, line("What do you see in the rain?", "बारिश में क्या दिखता है?", "ಮಳೆಯಲ್ಲಿ ಏನು ಕಾಣುತ್ತದೆ?"), { picture: "rain", keys: ["rain", "बारिश", "ಮಳೆ"] }),
  prompt("pic-bus", "picture", 1, 2, 30, line("What do you see by the bus?", "बस के पास क्या दिखता है?", "ಬಸ್ಸಿನ ಹತ್ತಿರ ಏನು ಕಾಣುತ್ತದೆ?"), { picture: "bus", keys: ["bus", "बस", "ಬಸ್"] }),
  prompt("ret-garden", "retell", 1, 3, 45, line("A girl watered a small plant. The plant grew one new leaf. Say it back.", "एक लड़की ने छोटे पौधे को पानी दिया. पौधे पर एक नया पत्ता आया. फिर से कहिए.", "ಒಬ್ಬ ಹುಡುಗಿ ಸಣ್ಣ ಗಿಡಕ್ಕೆ ನೀರು ಹಾಕಿದಳು. ಗಿಡಕ್ಕೆ ಒಂದು ಹೊಸ ಎಲೆ ಬಂತು. ಮತ್ತೆ ಹೇಳಿ."), { keys: ["plant", "leaf", "पौधे", "पत्ता", "ಗಿಡ", "ಎಲೆ"] }),
  prompt("ret-bus", "retell", 1, 3, 45, line("Ravi missed the bus. He walked with his sister. Say it back.", "रवि बस चूक गया. वह बहन के साथ चला. फिर से कहिए.", "ರವಿ ಬಸ್ ತಪ್ಪಿಸಿಕೊಂಡ. ಅವನು ಅಕ್ಕನೊಂದಿಗೆ ನಡೆದ. ಮತ್ತೆ ಹೇಳಿ."), { keys: ["bus", "sister", "बस", "बहन", "ಬಸ್", "ಅಕ್ಕ"] }),
  prompt("ret-rain", "retell", 1, 3, 45, line("Clouds came. The class went inside. Say it back.", "बादल आए. कक्षा अंदर गई. फिर से कहिए.", "ಮೋಡಗಳು ಬಂದವು. ತರಗತಿ ಒಳಗೆ ಹೋಯಿತು. ಮತ್ತೆ ಹೇಳಿ."), { keys: ["cloud", "class", "बादल", "कक्षा", "ಮೋಡ", "ತರಗತಿ"] }),
  prompt("ret-shop", "retell", 1, 3, 45, line("Meera bought a pencil. She gave a coin. Say it back.", "मीरा ने पेंसिल ली. उसने एक सिक्का दिया. फिर से कहिए.", "ಮೀರಾ ಪೆನ್ಸಿಲ್ ತಂದಳು. ಅವಳು ಒಂದು ನಾಣ್ಯ ಕೊಟ್ಟಳು. ಮತ್ತೆ ಹೇಳಿ."), { keys: ["pencil", "coin", "पेंसिल", "सिक्का", "ಪೆನ್ಸಿಲ್", "ನಾಣ್ಯ"] }),
  prompt("ret-well", "retell", 1, 3, 45, line("The bucket fell in the well. A friend pulled the rope. Say it back.", "बाल्टी कुएँ में गिरी. एक दोस्त ने रस्सी खींची. फिर से कहिए.", "ಬಕೆಟ್ ಬಾವಿಗೆ ಬಿತ್ತು. ಗೆಳೆಯ ಹಗ್ಗ ಎಳೆದ. ಮತ್ತೆ ಹೇಳಿ."), { keys: ["well", "rope", "कुएँ", "रस्सी", "ಬಾವಿ", "ಹಗ್ಗ"] }),
  prompt("show-book", "show", 3, 5, 30, line("Show a book and say what you like about it.", "एक किताब दिखाकर बताइए कि उसमें क्या अच्छा है.", "ಒಂದು ಪುಸ್ತಕ ತೋರಿಸಿ ಅದರಲ್ಲಿ ಏನು ಚೆನ್ನಾಗಿದೆ ಹೇಳಿ."), { keys: ["book", "किताब", "ಪುಸ್ತಕ"] }),
  prompt("show-seed", "show", 3, 5, 30, line("Show a seed and say where it can grow.", "एक बीज दिखाकर बताइए वह कहाँ उग सकता है.", "ಒಂದು ಬೀಜ ತೋರಿಸಿ ಅದು ಎಲ್ಲಿ ಬೆಳೆಯುತ್ತದೆ ಹೇಳಿ."), { keys: ["seed", "बीज", "ಬೀಜ"] }),
  prompt("show-map", "show", 3, 5, 30, line("Show the way from your house to school.", "अपने घर से स्कूल का रास्ता बताइए.", "ಮನೆಯಿಂದ ಶಾಲೆಗೆ ದಾರಿ ಹೇಳಿ."), { keys: ["school", "स्कूल", "ಶಾಲೆ"] }),
  prompt("show-bottle", "show", 3, 5, 30, line("Show a water bottle and say when you use it.", "पानी की बोतल दिखाकर बताइए आप उसे कब लेते हैं.", "ನೀರಿನ ಬಾಟಲಿ ತೋರಿಸಿ ನೀವು ಅದನ್ನು ಯಾವಾಗ ಬಳಸುತ್ತೀರಿ ಹೇಳಿ."), { keys: ["water", "पानी", "ನೀರು"] }),
  prompt("show-photo", "show", 3, 5, 30, line("Show a picture of your family and name one person.", "परिवार की तस्वीर दिखाकर एक व्यक्ति का नाम बताइए.", "ಕುಟುಂಬದ ಚಿತ್ರ ತೋರಿಸಿ ಒಬ್ಬರ ಹೆಸರು ಹೇಳಿ."), { keys: ["family", "परिवार", "ಕುಟುಂಬ"] }),
  prompt("role-way", "role", 4, 6, 20, line("Ask the way to the post office.", "डाकघर का रास्ता पूछिए.", "ಅಂಚೆ ಕಚೇರಿಯ ದಾರಿ ಕೇಳಿ."), { targets: ["left", "right", "straight", "बाएँ", "दाएँ", "सीधे", "ಎಡ", "ಬಲ", "ನೇರ"], lines: [line("Excuse me, where is the post office?", "क्षमा करें, डाकघर कहाँ है?", "ಕ್ಷಮಿಸಿ, ಅಂಚೆ ಕಚೇರಿ ಎಲ್ಲಿದೆ?"), line("Is it far from here?", "क्या यह यहाँ से दूर है?", "ಇಲ್ಲಿಂದ ದೂರವೇ?"), line("Thank you, I will walk.", "धन्यवाद, मैं चलूँगा.", "ಧನ್ಯವಾದ, ನಾನು ನಡೆಯುತ್ತೇನೆ.")] }),
  prompt("role-doctor", "role", 4, 6, 20, line("You are at the clinic.", "आप अस्पताल में हैं.", "ನೀವು ಆಸ್ಪತ್ರೆಯಲ್ಲಿದ್ದೀರಿ."), { targets: ["pain", "water", "rest", "दर्द", "पानी", "आराम", "ನೋವು", "ನೀರು", "ವಿಶ್ರಾಂತಿ"], lines: [line("What hurts?", "कहाँ दर्द है?", "ಎಲ್ಲಿ ನೋವು?"), line("Since when?", "कब से?", "ಯಾವಾಗಿನಿಂದ?"), line("Drink water and rest.", "पानी पिएँ और आराम करें.", "ನೀರು ಕುಡಿದು ವಿಶ್ರಾಂತಿ ಮಾಡಿ.")] }),
  prompt("role-shop", "role", 4, 6, 20, line("Buy a pencil at the shop.", "दुकान से पेंसिल लीजिए.", "ಅಂಗಡಿಯಲ್ಲಿ ಪೆನ್ಸಿಲ್ ತೆಗೆದುಕೊಳ್ಳಿ."), { targets: ["pencil", "rupee", "please", "पेंसिल", "रुपये", "कृपया", "ಪೆನ್ಸಿಲ್", "ರೂಪಾಯಿ", "ದಯವಿಟ್ಟು"], lines: [line("What do you need?", "आपको क्या चाहिए?", "ನಿಮಗೆ ಏನು ಬೇಕು?"), line("One pencil is two rupees.", "एक पेंसिल दो रुपये की है.", "ಒಂದು ಪೆನ್ಸಿಲ್ ಎರಡು ರೂಪಾಯಿ."), line("Here you are.", "यह लीजिए.", "ಇಗೋ ತೆಗೆದುಕೊಳ್ಳಿ.")] }),
  prompt("role-bus", "role", 4, 6, 20, line("Ask which bus goes to the market.", "पूछिए कौन सी बस बाज़ार जाती है.", "ಯಾವ ಬಸ್ ಮಾರುಕಟ್ಟೆಗೆ ಹೋಗುತ್ತದೆ ಕೇಳಿ."), { targets: ["market", "ticket", "stop", "बाज़ार", "टिकट", "स्टॉप", "ಮಾರುಕಟ್ಟೆ", "ಟಿಕೆಟ್", "ನಿಲ್ದಾಣ"], lines: [line("Which bus goes to the market?", "बाज़ार कौन सी बस जाती है?", "ಮಾರುಕಟ್ಟೆಗೆ ಯಾವ ಬಸ್?"), line("Where do I get down?", "मैं कहाँ उतरूँ?", "ನಾನು ಎಲ್ಲಿ ಇಳಿಯಲಿ?"), line("Please give me one ticket.", "कृपया एक टिकट दीजिए.", "ದಯವಿಟ್ಟು ಒಂದು ಟಿಕೆಟ್ ಕೊಡಿ.")] }),
  prompt("role-library", "role", 4, 6, 20, line("Ask for a story book.", "एक कहानी की किताब माँगिए.", "ಒಂದು ಕಥೆಯ ಪುಸ್ತಕ ಕೇಳಿ."), { targets: ["story", "week", "card", "कहानी", "हफ्ते", "कार्ड", "ಕಥೆ", "ವಾರ", "ಕಾರ್ಡ್"], lines: [line("Which book do you want?", "आप कौन सी किताब चाहते हैं?", "ಯಾವ ಪುಸ್ತಕ ಬೇಕು?"), line("You can keep it for one week.", "आप इसे एक हफ्ते रख सकते हैं.", "ಒಂದು ವಾರ ಇಟ್ಟುಕೊಳ್ಳಬಹುದು."), line("Bring your card next time.", "अगली बार कार्ड लाइए.", "ಮುಂದಿನ ಬಾರಿ ಕಾರ್ಡ್ ತನ್ನಿ.")] }),
  prompt("jam-water", "jam", 6, 8, 60, line("Talk for one minute about water.", "एक मिनट पानी के बारे में बोलिए.", "ಒಂದು ನಿಮಿಷ ನೀರಿನ ಬಗ್ಗೆ ಮಾತನಾಡಿ."), { keys: ["water", "पानी", "ನೀರು"] }),
  prompt("jam-friend", "jam", 6, 8, 60, line("Talk for one minute about a friend.", "एक मिनट एक दोस्त के बारे में बोलिए.", "ಒಂದು ನಿಮಿಷ ಗೆಳೆಯ ಬಗ್ಗೆ ಮಾತನಾಡಿ."), { keys: ["friend", "दोस्त", "ಗೆಳೆಯ"] }),
  prompt("jam-festival", "jam", 6, 8, 60, line("Talk for one minute about a festival.", "एक मिनट एक त्योहार के बारे में बोलिए.", "ಒಂದು ನಿಮಿಷ ಹಬ್ಬದ ಬಗ್ಗೆ ಮಾತನಾಡಿ."), { keys: ["festival", "त्योहार", "ಹಬ್ಬ"] }),
  prompt("jam-game", "jam", 6, 8, 60, line("Talk for one minute about a game.", "एक मिनट एक खेल के बारे में बोलिए.", "ಒಂದು ನಿಮಿಷ ಆಟದ ಬಗ್ಗೆ ಮಾತನಾಡಿ."), { keys: ["game", "खेल", "ಆಟ"] }),
  prompt("jam-tree", "jam", 6, 8, 60, line("Talk for one minute about a tree.", "एक मिनट एक पेड़ के बारे में बोलिए.", "ಒಂದು ನಿಮಿಷ ಮರದ ಬಗ್ಗೆ ಮಾತನಾಡಿ."), { keys: ["tree", "पेड़", "ಮರ"] }),
  prompt("deb-uniform", "debate", 8, 10, 90, line("Should schools have a uniform? Opening, reason, example, close.", "क्या स्कूल में वर्दी हो? शुरुआत, कारण, उदाहरण, अंत.", "ಶಾಲೆಯಲ್ಲಿ ಸಮವಸ್ತ್ರ ಬೇಕೇ? ಆರಂಭ, ಕಾರಣ, ಉದಾಹರಣೆ, ಮುಕ್ತಾಯ."), { keys: ["uniform", "वर्दी", "ಸಮವಸ್ತ್ರ"] }),
  prompt("deb-phone", "debate", 8, 10, 90, line("Should children use phones at home? Opening, reason, example, close.", "क्या बच्चे घर पर फ़ोन चलाएँ? शुरुआत, कारण, उदाहरण, अंत.", "ಮಕ್ಕಳು ಮನೆಯಲ್ಲಿ ಫೋನ್ ಬಳಸಬಹುದೇ? ಆರಂಭ, ಕಾರಣ, ಉದಾಹರಣೆ, ಮುಕ್ತಾಯ."), { keys: ["phone", "फ़ोन", "ಫೋನ್"] }),
  prompt("deb-play", "debate", 8, 10, 90, line("Is play as important as class? Opening, reason, example, close.", "क्या खेल कक्षा जितना ज़रूरी है? शुरुआत, कारण, उदाहरण, अंत.", "ಆಟ ತರಗತಿಯಷ್ಟೇ ಮುಖ್ಯವೇ? ಆರಂಭ, ಕಾರಣ, ಉದಾಹರಣೆ, ಮುಕ್ತಾಯ."), { keys: ["play", "खेल", "ಆಟ"] }),
  prompt("int-teacher", "debate", 8, 10, 90, line("Interview: why do you want to be a teacher?", "साक्षात्कार: आप शिक्षक क्यों बनना चाहते हैं?", "ಸಂದರ್ಶನ: ನೀವು ಶಿಕ್ಷಕರಾಗಲು ಏಕೆ ಬಯಸುತ್ತೀರಿ?"), { keys: ["teacher", "शिक्षक", "ಶಿಕ್ಷಕ"] }),
  prompt("int-shop", "debate", 8, 10, 90, line("Interview: tell us about a day in your shop.", "साक्षात्कार: अपनी दुकान के एक दिन के बारे में बताइए.", "ಸಂದರ್ಶನ: ನಿಮ್ಮ ಅಂಗಡಿಯ ಒಂದು ದಿನ ಹೇಳಿ."), { keys: ["shop", "दुकान", "ಅಂಗಡಿ"] }),
];

export function promptsFor(grade: number): SpeakPrompt[] {
  const fit = SPEAK.filter((item) => grade >= item.lo && grade <= item.hi);
  return fit.length ? fit : SPEAK.filter((item) => item.kind === "picture");
}
