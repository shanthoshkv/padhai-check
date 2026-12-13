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

export default async function handler(req: Request): Promise<Response> {
  const userID = process.env.BHASHINI_USER_ID;
  const ulcaApiKey = process.env.BHASHINI_API_KEY;
  if (!userID || !ulcaApiKey) return json({ error: "Bhashini is not configured" }, 501);
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const lang = new URL(req.url).searchParams.get("lang") ?? "en";
  if (!["kn", "hi", "en"].includes(lang)) return json({ error: "bad lang" }, 400);
  try {
    const audio = await req.arrayBuffer();
    if (!audio.byteLength) return json({ error: "no audio" }, 400);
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
