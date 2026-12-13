// Vercel Edge function: browser audio (client sends 16 kHz mono 16-bit WAV) -> Bhashini ULCA ASR -> { words }.
// Env: BHASHINI_USER_ID, BHASHINI_API_KEY. Bhashini returns no word timings,
// so start/end are 0 and the client retimes from the voice bursts.
export const config = { runtime: "edge" };

const CONFIG_URL = "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline";
const PIPELINE_ID = "64392f96daac500b55c543cd";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function base64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const MAX_BYTES = 2 * 1024 * 1024;
const LIMIT = 20;
const WINDOW_MS = 10 * 60 * 1000;
// ponytail: in-memory per edge instance, so the real cap is looser; move to a KV/Upstash limiter if abused.
const hits = new Map<string, number[]>();

const hostOf = (u: string | null) => { try { return u ? new URL(u).host : ""; } catch { return ""; } };

// Pure pre-checks (method, origin, declared size, rate limit); returns a Response to short-circuit, else null.
export function guard(req: Request, now = Date.now()): Response | null {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const from = hostOf(req.headers.get("origin")) || hostOf(req.headers.get("referer"));
  const allowed = [req.headers.get("host") ?? new URL(req.url).host, ...(process.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => hostOf(o.trim()) || o.trim())];
  if (!from || !allowed.includes(from)) return json({ error: "forbidden origin" }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return json({ error: "audio too large" }, 413);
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
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  return null;
}

export default async function handler(req: Request): Promise<Response> {
  const userID = process.env.BHASHINI_USER_ID;
  const ulcaApiKey = process.env.BHASHINI_API_KEY;
  if (!userID || !ulcaApiKey) return json({ error: "Bhashini is not configured" }, 501);
  const blocked = guard(req);
  if (blocked) return blocked;
  const lang = new URL(req.url).searchParams.get("lang") ?? "en";
  if (!["kn", "hi", "en", "ta", "te", "mr"].includes(lang)) return json({ error: "bad lang" }, 400);
  try {
    const audio = await req.arrayBuffer();
    if (!audio.byteLength) return json({ error: "no audio" }, 400);
    if (audio.byteLength > MAX_BYTES) return json({ error: "audio too large" }, 413);
    const cfg = await fetch(CONFIG_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", userID, ulcaApiKey },
      body: JSON.stringify({
        pipelineTasks: [{ taskType: "asr", config: { language: { sourceLanguage: lang } } }],
        pipelineRequestConfig: { pipelineId: PIPELINE_ID },
      }),
    }).then((r) => r.json());
    const asr = cfg.pipelineResponseConfig?.[0]?.config?.[0];
    const auth = cfg.pipelineInferenceAPIEndPoint?.inferenceApiKey;
    const res = await fetch(cfg.pipelineInferenceAPIEndPoint?.callbackUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", [auth?.name ?? "Authorization"]: auth?.value ?? "" },
      body: JSON.stringify({
        pipelineTasks: [
          { taskType: "asr", config: { language: { sourceLanguage: lang }, serviceId: asr?.serviceId, audioFormat: "wav", samplingRate: 16000 } },
        ],
        inputData: { audio: [{ audioContent: base64(audio) }] },
      }),
    });
    if (!res.ok) return json({ error: `Bhashini ${res.status}` }, 502);
    const data = await res.json();
    const text: string = data.pipelineResponse?.[0]?.output?.[0]?.source ?? "";
    const words = text.trim().split(/\s+/).filter(Boolean).map((w) => ({ text: w, start: 0, end: 0, confidence: 0.8 }));
    return json({ words });
  } catch {
    return json({ error: "STT failed" }, 502);
  }
}
