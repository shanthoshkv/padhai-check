# Padhai Check

A voice-first reading assessment for India's classrooms. A child reads a passage aloud in Kannada, Hindi or English. Padhai Check scores accuracy, speed (WCPM) and pauses at punctuation, then gives the teacher a class dashboard, a printable report and targeted practice.

**Live:** https://padhai-check.vercel.app

**Demo video:** https://youtu.be/7ACbwNd67xs

Everything runs in the browser. There is no server and no API key, and the class data stays on the device.

## Run it

**Docker**
```bash
docker compose up --build
# open http://localhost:3000
```

**Node 20+**
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 18 tests
npm run build    # static site in dist/
```

**Hosting:** `dist/` is a static site, so any static host works (Vercel, Netlify, GitHub Pages). It needs SPA fallback to `index.html`.

## Demo mode vs live mode

- **Demo mode (on by default):** scripted readings with real timestamps. It needs no microphone and is the fastest way to see the whole flow.
- **Live mode:** turn demo mode off on the launch screen. This uses the microphone and needs:
  - Chrome or Edge, because live recognition uses the Web Speech API
  - **HTTPS or `localhost`**, because browsers block the mic on plain `http://<LAN-IP>`

## Speech engines and privacy

| Engine | When | Notes |
|---|---|---|
| Web Speech | default live mode | The browser vendor (Google for Chrome) processes the audio in the cloud. Word timings are estimated, then re-aligned to the voice bursts the mic picks up, so live speed scores are **approximate**. |
| Indian STT | `VITE_STT_URL` set at build time | Your own engine (e.g. Bhashini / AI4Bharat). It receives the POSTed audio and must return `{ "words": [{ "text", "start", "end", "confidence" }] }`. Requests time out after 15 s and fall back to Web Speech. **This is the recommended production path for children's audio (DPDP Act).** |

```bash
VITE_STT_URL=https://your-stt/transcribe docker compose up --build
```

### Bhashini on Vercel

`api/stt.ts` proxies recordings to Bhashini (ULCA ASR). In the Vercel project set `VITE_STT_URL=/api/stt` (build-time), `BHASHINI_USER_ID` and `BHASHINI_API_KEY`, then redeploy. Without the two keys the function returns 501 and the app keeps Web Speech. Bhashini gives no word timings, so the app times the words from the voice bursts. Browser audio is WebM; if Bhashini rejects it, convert it server-side or fall back to Web Speech (untested against the live service).

## Data

- The class lives in `localStorage`, and recordings live in IndexedDB on that one device. **Clearing the browser deletes the class.**
- To back up, open the Report and tap **Save the class file**. The report shows when you last saved. **Open a class file** restores it or moves it to another device.
- If storage fills up, the app warns you to export.
- India map (`src/score/indiaMap.ts`): state boundaries from [udit-001/india-maps-data](https://github.com/udit-001/india-maps-data) (curated from public Census/Survey of India data; repo declares no license), simplified by script; shows India's official boundary.

## Stack

React 18, TypeScript, Vite, Tailwind, Vitest. Installable PWA with an offline shell. Served by nginx in Docker.

## Roadmap

- **APAAR ID** (portable student record): not stored today. It is sensitive personal data under the DPDP Act 2023 and needs consent design first.
- **On-device Indian STT** (AI4Bharat models) so offline schools need no network.
- **Real VSK integration**: needs a state MoU; today's export is file-based.
- **Live Bhashini validation**: the proxy exists but is untested against the live service.
