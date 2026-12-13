# Padhai Check

A voice-first reading assessment for India's classrooms. A child reads a passage aloud in Kannada, Hindi, English, Tamil, Telugu or Marathi. Padhai Check scores accuracy, speed (WCPM) and pauses at punctuation, then gives the teacher a class dashboard, a printable report and targeted practice.

**Live:** https://padhai-check.vercel.app

**Demo video:** https://youtu.be/7ACbwNd67xs

**2-minute guided tour:** https://padhai-check.vercel.app/#/tour

Everything runs in the browser. There is no server and no API key, and the class data stays on the device.

## What it does

**Teacher**
- **Start:** the first screen asks who you are, then shows only that role's actions. Class setup sits in the teacher list the first time.
- **Check:** a child reads a passage aloud; the app scores accuracy, speed (WCPM) and pauses, and flags the error type. Classes are grades 1–10. Grade targets use Hasbrouck & Tindal spring ORF norms for English and NIPUN, then provisional Indic rates, for the other languages.
- **Expression (beta):** pitch, loudness and pace are summarised on the Rasinski scale. The label stays beta until teachers mark agreement.
- **Words:** a small spaced-repetition bank from glossary words and misreads. The parent link shows how many new words were added this week, not the list.
- **Exam practice:** original language and reasoning items for JNVST, NMMS, AISSEE and a Karnataka scholarship set. Copy says practice. NTSE is omitted because it has not been held since about 2021.
- **Growth:** a teacher sees words-per-minute gained this term next to the class median, and a short list of children ready for the next grade. There is no public rank.
- **Live read-along:** the passage highlights word by word as the child reads.
- **Class dashboard:** levels, progress over time, children who need attention, and a per-child card with the teacher's own corrections, voice notes and a reading-milestone passport.
- **Practice groups:** children grouped by need, with generated practice passages and questions, and printable practice sheets per group.
- **Voice commands:** a command bar on the class and check screens ("next child", "mark Ravi absent", "show weak readers"), by Wispr Flow dictation, typing or the mic.
- **Whole-class mode:** check every child in one sitting; absent children are skipped and the app moves to the next child.
- **Report:** printable class report, with a class-file backup.
- **Time saved:** estimate against paper assessment (assumptions, to be calibrated with teachers).
- **Reading Mela:** big-screen projector view for a school reading day: children checked per class, with a start button.

**Parent and child**
- **Parent link:** a link or QR with the child's progress, in the parent's language. The link carries the data; nothing is sent to a server. Links expire after 30 days. The message can be heard as recorded Kannada, Hindi or English clips.
- **Home reading:** a child-facing screen with **Read with me**: a levelled story with a picture, highlighted as the child reads, no score.
- **Story library:** 24 short original stories (four ASER levels in each of six languages), each with a comprehension question.
- **Self check:** adult learners (ULLAS-style), students and professionals check their own reading speed and accuracy.
- **Numeracy:** spoken number questions, scored from what the child says.
- **Speak (beta):** picture talk, retell, show and tell, role play, one minute, and a debate card. One praise and one tip. Grades 1–3 see no numbers.
- **Recordings:** kept on this device only after a yes. The first clip and the latest three stay. Delete clears them.
- **Daily speak:** one prompt a day, a streak that resets quietly after a missed day, home-language sentences to repeat in English, and turn-taking on one phone.

**Head teacher, district, state**
- **School roll-up:** classes in one school, with a UDISE+ style school code.
- **District view:** schools compared, with data-quality flags (sudden jumps, implausible gains) for double-checking. Flags are not accusations. Open a school, then a class, to see anonymised counts (levels, WCPM bands, needs); no names leave the class.
- **Exports:** a NIPUN-style CSV with one row per class, and a printable district report.
- **India map:** state and district drill-down (`public/geo`) with the weakest districts listed.
- **Reports aligned to NIPUN / NAS / UDISE+:** includes a mock VSK-style export. The format is a guess, not an official schema.
- **Benchmark and calibration:** how often the app agrees with the teacher's ear, per language. Word pairs that teachers correct 3+ times are accepted in new checks; the screen shows agreement before and after, measured leave-one-out.
- **Curriculum and content:** DIKSHA links, and teacher-made or generated passages.

**Language:** children can read in Kannada, Hindi, English, Tamil, Telugu or Marathi. The interface has an English / Hindi / Kannada toggle; child-facing lines (instructions, praise, parent line) are native in all six. The Tamil, Telugu and Marathi passages need review by a native teacher.

## Demo data

All demo data is synthetic and deterministic (`src/synth.ts`): about 550 children across 6 schools in a fictional Yelahanka block, built from a fixed seed. No real children. State figures on the map are ASER 2024 rural government schools: Grade 3 children who can read a Grade 2 text, Grade 3 subtraction, Grade 5 reading, and the share in a government school. Each district uses its state figure. Goa, Manipur, Delhi, Ladakh, and the small territories are not in that table. Bengaluru Urban's NIPUN share is still the synthetic demo classes. The hero demo clips in `public/audio` are synthetic text-to-speech (Kannada), not recordings of children.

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
npm test         # 113 tests (CI runs build + tests on every push)
npm run eval     # accuracy harness, see eval/README.md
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
| Edge neural TTS | the app speaks (`npm run dev` or Vercel) | Microsoft neural voices: Neerja (English), Swara (Hindi), Sapna (Kannada), Pallavi (Tamil), Shruti (Telugu), Aarohi (Marathi). No API key. The spoken line is sent to Microsoft. If `/api/tts` fails, the browser voice is used. Docker's static site has no proxy, so it keeps the browser voice. |
| Web Speech | default live mode, and the TTS fallback | The browser vendor (Google for Chrome) processes the audio in the cloud. Word timings are estimated, then re-aligned to the voice bursts the mic picks up, so live speed scores are **approximate**. |
| Indian STT | `VITE_STT_URL` set at build time | Your own engine (e.g. Bhashini / AI4Bharat). It receives the POSTed audio and must return `{ "words": [{ "text", "start", "end", "confidence" }] }`. Requests time out after 15 s and fall back to Web Speech. **This is the recommended production path for children's audio (DPDP Act).** |

```bash
VITE_STT_URL=https://your-stt/transcribe docker compose up --build
```

### Bhashini on Vercel

`api/stt.ts` proxies recordings to Bhashini (ULCA ASR). In the Vercel project set `VITE_STT_URL=/api/stt` (build-time), `BHASHINI_USER_ID` and `BHASHINI_API_KEY`, then redeploy. Without the two keys the function returns 501 and the app keeps Web Speech. Bhashini gives no word timings, so the app times the words from the voice bursts. Browser audio is WebM; if Bhashini rejects it, convert it server-side or fall back to Web Speech (untested against the live service).

## Data

- The class lives in `localStorage`, and recordings live in IndexedDB on that one device. **Clearing the browser deletes the class.**
- To back up, open the Report and tap **Save the class file**. The report shows when you last saved. **Open a class file** restores it or moves it to another device.
- If storage fills up, the app warns you to export. Older checks are compacted (word-level timings trimmed, summaries kept) so a class fits in browser storage longer, and the app asks the browser to keep its storage persistent.
- India map (`src/score/indiaMap.ts`): state boundaries from [udit-001/india-maps-data](https://github.com/udit-001/india-maps-data) (curated from public Census/Survey of India data; repo declares no license), simplified by script; shows India's official boundary.

## Stack

React 18, TypeScript, Vite, Tailwind, Vitest. Installable PWA; the service worker caches the app, screens and demo audio for offline use. Served by nginx in Docker.

## Security

- `vercel.json` and `nginx.conf` set a strict Content-Security-Policy (`default-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, a referrer policy and a permissions policy that allows only the microphone.
- `api/stt.ts` only accepts same-origin requests (or `ALLOWED_ORIGINS`), caps uploads at 2 MB and rate-limits each IP (20 per 10 minutes, in memory per instance).

## Roadmap

- **APAAR ID** (portable student record): not stored today. It is sensitive personal data under the DPDP Act 2023 and needs consent design first.
- **On-device Indian STT** (AI4Bharat models) so offline schools need no network.
- **Real VSK integration**: needs a state MoU; today's export is file-based.
- **Live Bhashini validation**: the proxy exists but is untested against the live service.
- **Real accuracy numbers**: `eval/` holds synthetic samples; it needs consented, teacher-labelled recordings.
- **Optional sync server** for live district views, with DPDP Act compliance designed first.
