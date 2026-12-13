import type { Lang } from "./types";

/** Reading languages (what a child reads in). The screen language list is UI_LANGS in i18n.ts. */
export const READ_LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: "kn", label: "ಕನ್ನಡ", speech: "kn-IN" },
  { id: "hi", label: "हिन्दी", speech: "hi-IN" },
  { id: "ta", label: "தமிழ்", speech: "ta-IN" },
  { id: "te", label: "తెలుగు", speech: "te-IN" },
  { id: "mr", label: "मराठी", speech: "mr-IN" },
  { id: "en", label: "English", speech: "en-IN" },
];

export const SPEECH_TAG = Object.fromEntries(READ_LANGS.map((l) => [l.id, l.speech])) as Record<Lang, string>;

const EXTRA_TAG: Record<string, string> = {
  bn: "bn-IN", gu: "gu-IN", ml: "ml-IN", pa: "pa-IN", or: "or-IN", as: "as-IN", ur: "ur-IN",
  kok: "kok-IN", ne: "ne-IN", sa: "sa-IN", sd: "sd-IN", ks: "ks-IN", doi: "doi-IN",
  mni: "mni-IN", brx: "brx-IN", sat: "sat-IN", mai: "mai-IN",
};

export function speechTag(lang: string): string {
  return SPEECH_TAG[lang as Lang] ?? EXTRA_TAG[lang] ?? "en-IN";
}
