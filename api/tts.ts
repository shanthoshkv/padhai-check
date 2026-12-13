import { synthesize } from "./synthesize.js";
import { neuralVoice, prosodyRate } from "./voices.js";

export const config = { runtime: "nodejs", maxDuration: 20 };

const MAX_CHARS = 2000;
const MAX_BYTES = 16_000;
const LIMIT = 300;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const hostOf = (value: string | null) => {
  try {
    return value ? new URL(value).host : "";
  } catch (error) {
    console.error("tts", error);
    return "";
  }
};

export function guard(req: Request, now = Date.now()): Response | null {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const from = hostOf(req.headers.get("origin")) || hostOf(req.headers.get("referer"));
  const allowed = [req.headers.get("host") ?? new URL(req.url).host, ...(process.env.ALLOWED_ORIGINS ?? "").split(",").map((item) => hostOf(item.trim()) || item.trim())];
  if (!from || !allowed.includes(from)) return json({ error: "forbidden origin" }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return json({ error: "text too long" }, 413);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    return new Response(JSON.stringify({ error: "rate limited" }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": String(Math.ceil((recent[0] + WINDOW_MS - now) / 1000)) },
    });
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [key, times] of hits) if (now - times[times.length - 1] > WINDOW_MS) hits.delete(key);
  return null;
}

export async function handleTts(req: Request): Promise<Response> {
  const blocked = guard(req);
  if (blocked) return blocked;
  let body: { text?: unknown; lang?: unknown; rate?: unknown };
  try {
    body = await req.json();
  } catch (error) {
    console.error("tts", error);
    return json({ error: "bad json" }, 400);
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = typeof body.lang === "string" ? body.lang : "en";
  if (!text) return json({ error: "no text" }, 400);
  if (text.length > MAX_CHARS) return json({ error: "text too long" }, 413);
  const voice = neuralVoice(lang);
  if (!voice) return json({ error: "no neural voice" }, 404);
  const rate = prosodyRate(typeof body.rate === "number" ? body.rate : 1);
  try {
    const audio = await synthesize(text, voice, rate);
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("tts", error);
    return json({ error: "TTS failed" }, 502);
  }
}

export default { fetch: handleTts };
