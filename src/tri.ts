import { useT } from "./i18n";

// Hindi and Kannada for the newest screens. Other interface languages fall back to English.
// ponytail: separate from i18n.ts so the 20 locale packs are not forced to carry these yet.
const WORDS: Record<string, [string, string]> = {
  "Class": ["कक्षा", "ತರಗತಿ"],
  "On target": ["लक्ष्य पर", "ಗುರಿಯಲ್ಲಿ"],
  "Need help": ["मदद चाहिए", "ಸಹಾಯ ಬೇಕು"],
  "Not checked this week": ["इस हफ़्ते जाँच नहीं", "ಈ ವಾರ ಪರೀಕ್ಷೆ ಇಲ್ಲ"],
  "Add a student": ["बच्चा जोड़ें", "ಮಗುವನ್ನು ಸೇರಿಸಿ"],
  "Student name": ["बच्चे का नाम", "ಮಗುವಿನ ಹೆಸರು"],
  "Add student": ["जोड़ें", "ಸೇರಿಸಿ"],
  "Add by voice": ["बोलकर जोड़ें", "ಮಾತಿನಿಂದ ಸೇರಿಸಿ"],
  "Say name, words a minute, and accuracy percent.": ["नाम, प्रति मिनट शब्द और सटीकता प्रतिशत बोलें.", "ಹೆಸರು, ನಿಮಿಷಕ್ಕೆ ಪದಗಳು ಮತ್ತು ನಿಖರತೆ ಶೇಕಡಾ ಹೇಳಿ."],
  "Class average": ["कक्षा औसत", "ತರಗತಿ ಸರಾಸರಿ"],
  "Search by name": ["नाम से खोजें", "ಹೆಸರಿನಿಂದ ಹುಡುಕಿ"],
  "Weakest first": ["कमज़ोर पहले", "ದುರ್ಬಲರು ಮೊದಲು"],
  "Download CSV": ["CSV डाउनलोड", "CSV ಡೌನ್‌ಲೋಡ್"],
  "Class PDF": ["कक्षा PDF", "ತರಗತಿ PDF"],
  "Compare classes PDF": ["कक्षाओं की तुलना PDF", "ತರಗತಿ ಹೋಲಿಕೆ PDF"],
  "Student PDF": ["बच्चे की PDF", "ಮಗುವಿನ PDF"],
  "All": ["सभी", "ಎಲ್ಲಾ"],
  "Not checked": ["जाँच नहीं", "ಪರೀಕ್ಷೆ ಇಲ್ಲ"],
  "no checks yet": ["अभी कोई जाँच नहीं", "ಇನ್ನೂ ಪರೀಕ್ಷೆ ಇಲ್ಲ"],
  "checks": ["जाँच", "ಪರೀಕ್ಷೆಗಳು"],
  "Date": ["तारीख", "ದಿನಾಂಕ"],
  "Accuracy": ["सटीकता", "ನಿಖರತೆ"],
  "Add": ["जोड़ें", "ಸೇರಿಸಿ"],
  "Note (optional)": ["टिप्पणी (वैकल्पिक)", "ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)"],
  "Rename": ["नाम बदलें", "ಹೆಸರು ಬದಲಿಸಿ"],
  "Delete": ["हटाएँ", "ಅಳಿಸಿ"],
  "Remove": ["हटाएँ", "ತೆಗೆಯಿರಿ"],
  "Save": ["सहेजें", "ಉಳಿಸಿ"],
  "Copied ✓": ["कॉपी हो गया ✓", "ನಕಲಿಸಲಾಗಿದೆ ✓"],
  "Saved ✓": ["सहेजा गया ✓", "ಉಳಿಸಲಾಗಿದೆ ✓"],
  "Read": ["पढ़ें", "ಓದಿ"],
  "Everyone": ["सभी", "ಎಲ್ಲರೂ"],
  "Words right": ["सही शब्द", "ಸರಿಯಾದ ಪದಗಳು"],
};

export function useTri() {
  const { lang } = useT();
  return (text: string) => (lang === "hi" ? WORDS[text]?.[0] : lang === "kn" ? WORDS[text]?.[1] : undefined) ?? text;
}
