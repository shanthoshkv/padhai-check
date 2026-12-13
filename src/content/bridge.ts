export interface Pair { home: string; en: string }
export interface ListenItem { steps: ("sun" | "market" | "school" | "rain" | "bus")[]; en: string; hi: string; kn: string }

export const KN_EN: Pair[] = [
  { home: "ನಾನು ಶಾಲೆಗೆ ಹೋಗುತ್ತೇನೆ", en: "I go to school" },
  { home: "ಇದು ನನ್ನ ಪುಸ್ತಕ", en: "This is my book" },
  { home: "ನನಗೆ ನೀರು ಬೇಕು", en: "I want water" },
  { home: "ಅವನು ನನ್ನ ಗೆಳೆಯ", en: "He is my friend" },
  { home: "ಮಳೆ ಬರುತ್ತಿದೆ", en: "Rain is coming" },
  { home: "ದಯವಿಟ್ಟು ಕುಳಿತುಕೊಳ್ಳಿ", en: "Please sit down" },
  { home: "ನಾನು ಅನ್ನ ತಿನ್ನುತ್ತೇನೆ", en: "I eat rice" },
  { home: "ಬಸ್ ಬಂದಿದೆ", en: "The bus has come" },
  { home: "ಇದು ನನ್ನ ಮನೆ", en: "This is my house" },
  { home: "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ", en: "I am fine" },
  { home: "ಅವಳು ಹಾಡುತ್ತಾಳೆ", en: "She is singing" },
  { home: "ನಾಳೆ ಶಾಲೆ ಇದೆ", en: "There is school tomorrow" },
  { home: "ನನಗೆ ಸಹಾಯ ಮಾಡಿ", en: "Please help me" },
  { home: "ಇದು ಹಳೆಯ ಕಥೆ", en: "This is an old story" },
  { home: "ನಾನು ಓಡುತ್ತೇನೆ", en: "I run" },
  { home: "ಸೂರ್ಯ ಮೂಡಿದೆ", en: "The sun is up" },
  { home: "ನಮಗೆ ಆಟ ಬೇಕು", en: "We want to play" },
  { home: "ದಾರಿ ಎಡಕ್ಕೆ", en: "The way is to the left" },
  { home: "ನಾನು ಪೆನ್ಸಿಲ್ ತಂದೆ", en: "I brought a pencil" },
  { home: "ಧನ್ಯವಾದ", en: "Thank you" },
];

export const HI_EN: Pair[] = [
  { home: "मैं स्कूल जाता हूँ", en: "I go to school" },
  { home: "यह मेरी किताब है", en: "This is my book" },
  { home: "मुझे पानी चाहिए", en: "I want water" },
  { home: "वह मेरा दोस्त है", en: "He is my friend" },
  { home: "बारिश आ रही है", en: "Rain is coming" },
  { home: "कृपया बैठिए", en: "Please sit down" },
  { home: "मैं चावल खाता हूँ", en: "I eat rice" },
  { home: "बस आ गई", en: "The bus has come" },
  { home: "यह मेरा घर है", en: "This is my house" },
  { home: "मैं ठीक हूँ", en: "I am fine" },
  { home: "वह गा रही है", en: "She is singing" },
  { home: "कल स्कूल है", en: "There is school tomorrow" },
  { home: "मेरी मदद कीजिए", en: "Please help me" },
  { home: "यह पुरानी कहानी है", en: "This is an old story" },
  { home: "मैं दौड़ता हूँ", en: "I run" },
  { home: "सूरज निकला है", en: "The sun is up" },
  { home: "हम खेलना चाहते हैं", en: "We want to play" },
  { home: "रास्ता बाईं ओर है", en: "The way is to the left" },
  { home: "मैं पेंसिल लाया", en: "I brought a pencil" },
  { home: "धन्यवाद", en: "Thank you" },
];

export const LISTEN: ListenItem[] = [
  { steps: ["sun", "bus"], en: "Tap the sun, then the bus.", hi: "धूप पर दबाएँ, फिर बस पर.", kn: "ಬಿಸಿಲು ಒತ್ತಿ, ನಂತರ ಬಸ್." },
  { steps: ["school", "market", "rain"], en: "Tap the school, then the market, then the rain.", hi: "स्कूल, फिर बाज़ार, फिर बारिश दबाएँ.", kn: "ಶಾಲೆ, ನಂತರ ಮಾರುಕಟ್ಟೆ, ನಂತರ ಮಳೆ ಒತ್ತಿ." },
  { steps: ["rain", "sun"], en: "Tap the rain, then the sun.", hi: "बारिश पर दबाएँ, फिर धूप पर.", kn: "ಮಳೆ ಒತ್ತಿ, ನಂತರ ಬಿಸಿಲು." },
  { steps: ["bus", "school", "market"], en: "Tap the bus, then the school, then the market.", hi: "बस, फिर स्कूल, फिर बाज़ार दबाएँ.", kn: "ಬಸ್, ನಂತರ ಶಾಲೆ, ನಂತರ ಮಾರುಕಟ್ಟೆ ಒತ್ತಿ." },
];
