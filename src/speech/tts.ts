import type { Lang } from "../types";

const TAG: Record<Lang, string> = { kn: "kn-IN", hi: "hi-IN", en: "en-IN" };

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const prefix = TAG[lang].slice(0, 2).toLowerCase();
  return voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

export function speak(text: string, lang: Lang): Promise<void> {
  if (!canSpeak() || !text.trim()) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  const parts = text
    .split(/(?<=[.!?।])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks = parts.length ? parts : [text.trim()];
  return new Promise((resolve) => {
    let index = 0;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearInterval(keep);
      resolve();
    };
    const keep = window.setInterval(() => {
      if (!synth.speaking) return;
      synth.pause();
      synth.resume();
    }, 8000);
    const next = () => {
      if (index >= chunks.length) {
        finish();
        return;
      }
      const utter = new SpeechSynthesisUtterance(chunks[index]);
      index += 1;
      utter.lang = TAG[lang];
      utter.rate = 0.92;
      const voice = pickVoice(lang);
      if (voice) utter.voice = voice;
      utter.onend = next;
      utter.onerror = next;
      synth.speak(utter);
    };
    window.setTimeout(finish, 8000);
    if (synth.getVoices().length) next();
    else {
      const onVoices = () => {
        synth.removeEventListener("voiceschanged", onVoices);
        next();
      };
      synth.addEventListener("voiceschanged", onVoices);
      window.setTimeout(() => {
        if (index === 0) next();
      }, 300);
    }
  });
}

export async function speakWithGaps(parts: { text: string; gap: number }[], lang: Lang) {
  for (const part of parts) {
    await speak(part.text, lang);
    if (part.gap > 0) await new Promise((resolve) => window.setTimeout(resolve, part.gap));
  }
}
