import type { Lang } from "./types";

/** Reading languages (what a child reads in). UI languages are only en/hi/kn: see UiLang in i18n.ts. */
export const READ_LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: "kn", label: "ಕನ್ನಡ", speech: "kn-IN" },
  { id: "hi", label: "हिन्दी", speech: "hi-IN" },
  { id: "ta", label: "தமிழ்", speech: "ta-IN" },
  { id: "te", label: "తెలుగు", speech: "te-IN" },
  { id: "mr", label: "मराठी", speech: "mr-IN" },
  { id: "en", label: "English", speech: "en-IN" },
];

export const SPEECH_TAG = Object.fromEntries(READ_LANGS.map((l) => [l.id, l.speech])) as Record<Lang, string>;
