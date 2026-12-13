import { speechTag } from "../langs";

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

type VoicePick = { lang: string; localService?: boolean; default?: boolean };

function voiceTag(lang: string): string {
  return lang.toLowerCase().replace(/_/g, "-");
}

/** Offline fallback when /api/tts is down. en-IN beats en-US. A voice for another language is never used. */
export function chooseVoice<T extends VoicePick>(lang: string, voices: T[]): T | undefined {
  const tag = voiceTag(speechTag(lang));
  const prefix = tag.split("-")[0];
  let best: T | undefined;
  let bestScore = 0;
  for (const voice of voices) {
    const spoken = voiceTag(voice.lang);
    const exact = spoken === tag;
    const family = spoken.split("-")[0] === prefix;
    if (!exact && !family) continue;
    const score = (exact ? 4 : 0) + (voice.localService ? 2 : 0) + (voice.default ? 1 : 0);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

let turn = 0;
let clip: HTMLAudioElement | null = null;
let clipUrl = "";
let inflight: AbortController | null = null;

/** Stop neural playback and the browser voice. Mic start calls this so the app does not hear itself. */
export function stopSpeaking() {
  turn += 1;
  inflight?.abort();
  inflight = null;
  window.speechSynthesis?.cancel();
  if (clip) {
    clip.pause();
    clip.removeAttribute("src");
    clip.load();
    clip = null;
  }
  if (clipUrl) {
    URL.revokeObjectURL(clipUrl);
    clipUrl = "";
  }
}

function piecesOf(text: string): string[] {
  if (text.length <= 1800) return [text];
  const parts = text.split(/(?<=[.!?।])\s+/).map((part) => part.trim()).filter(Boolean);
  const pieces: string[] = [];
  let buf = "";
  for (const part of parts.length ? parts : [text]) {
    const next = buf ? `${buf} ${part}` : part;
    if (buf && next.length > 1500) {
      pieces.push(buf);
      buf = part;
    } else buf = next;
  }
  if (buf) pieces.push(buf);
  return pieces.length ? pieces : [text.slice(0, 1800)];
}

async function neuralClip(text: string, lang: string, rate: number): Promise<Blob | null> {
  const ctrl = new AbortController();
  inflight = ctrl;
  const timer = window.setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang, rate }),
      signal: ctrl.signal,
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("audio")) return null;
    return await res.blob();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    if (inflight === ctrl) inflight = null;
  }
}

function playBlob(blob: Blob, mine: number): Promise<boolean> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    clip = audio;
    clipUrl = url;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (clip === audio) {
        clip = null;
        URL.revokeObjectURL(url);
        clipUrl = "";
      }
      resolve(ok && mine === turn);
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.onpause = () => { if (mine !== turn) finish(false); };
    void audio.play().catch(() => finish(false));
  });
}

function speakLocal(text: string, lang: string, rate: number, mine: number): Promise<void> {
  if (!canSpeak() || mine !== turn || !text.trim()) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  const parts = text.split(/(?<=[.!?।])\s+/).map((part) => part.trim()).filter(Boolean);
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
      if (mine !== turn || index >= chunks.length) {
        finish();
        return;
      }
      const utter = new SpeechSynthesisUtterance(chunks[index]);
      index += 1;
      utter.lang = speechTag(lang);
      utter.rate = Math.min(1.6, Math.max(0.4, rate));
      const voice = chooseVoice(lang, synth.getVoices());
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
      window.setTimeout(() => { if (index === 0) next(); }, 300);
    }
  });
}

/** Speak with a Microsoft neural voice. Falls back to the browser voice if the proxy is down. */
export async function speak(text: string, lang: string, rate = 1): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  stopSpeaking();
  const mine = turn;
  for (const piece of piecesOf(trimmed)) {
    const blob = await neuralClip(piece, lang, rate);
    if (mine !== turn) return;
    if (!blob) {
      await speakLocal(piece, lang, rate === 1 ? 0.92 : rate, mine);
      return;
    }
    const played = await playBlob(blob, mine);
    if (mine !== turn) return;
    if (!played) {
      await speakLocal(piece, lang, rate === 1 ? 0.92 : rate, mine);
      return;
    }
  }
}

export async function speakWithGaps(parts: { text: string; gap: number }[], lang: string) {
  for (const part of parts) {
    await speak(part.text, lang);
    if (part.gap > 0) await new Promise((resolve) => window.setTimeout(resolve, part.gap));
  }
}
