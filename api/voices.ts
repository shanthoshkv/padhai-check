/** Microsoft Edge neural voices. One female voice per language the app can speak. */
const VOICES: Record<string, string> = {
  en: "en-IN-NeerjaNeural",
  hi: "hi-IN-SwaraNeural",
  kn: "kn-IN-SapnaNeural",
  ta: "ta-IN-PallaviNeural",
  te: "te-IN-ShrutiNeural",
  mr: "mr-IN-AarohiNeural",
  ml: "ml-IN-SobhanaNeural",
  bn: "bn-IN-TanishaaNeural",
  gu: "gu-IN-DhwaniNeural",
  pa: "pa-IN-VaaniNeural",
  or: "or-IN-SubhasiniNeural",
  as: "as-IN-YashicaNeural",
  ur: "ur-IN-GulNeural",
  ne: "ne-NP-HemkalaNeural",
};

export function neuralVoice(lang: string): string | undefined {
  return VOICES[lang];
}

/** Edge SSML rate. 1 is the voice's natural pace. */
export function prosodyRate(rate: number): string {
  const clamped = Math.min(1.6, Math.max(0.4, Number.isFinite(rate) ? rate : 1));
  const pct = Math.round((clamped - 1) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === '"' ? "&quot;" : "&apos;");
}
