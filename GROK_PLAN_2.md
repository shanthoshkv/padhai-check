# Padhai Check: plan 2 (landing page + speaking skills), handoff to Grok Build

## 0. Read first

`GROK_PLAN.md` is plan 1. Its grade ladder, expression scoring, vocabulary, exam prep and hold-to-talk work is in commits `9b320fa` and `f38ec1f`. **Do not redo it.** Read the code before assuming anything is missing.

**App:** voice-first reading assessment for Indian government schools. React 18, TypeScript, Vite, Tailwind, Vitest. Fully client-side: data in `localStorage` + IndexedDB. Six reading languages (kn, hi, en, ta, te, mr), UI in en/hi/kn.

### Rules
1. `npm run build && npm test` green before each commit. One commit per phase. **Do not push or deploy.**
2. No new npm deps, no server, no accounts, no AI model, no real child data. Demo data stays synthetic and deterministic.
3. New UI strings go in `src/strings/<feature>.ts` with hi and kn (`src/i18n.test.ts` fails otherwise).
4. Pure logic goes in `src/score/*.ts` with one small test. Screens stay thin. New screens are lazy chunks; main JS stays at or below 360 kB.
5. Reuse first: `score/filler.ts` (`countFillers`), `score/prosody.ts` (`scoreProsody`), `score/retell.ts` (`retellScore`), `score/srs.ts`, `speech/stt.ts` (`startLive`, `holdTalk`), `speech/audioStore.ts` (`saveClip`, `loadClip`, `deleteClip`), `speech/tts.ts`, `ui.tsx` (`BigButton`, `WisprField`, `MicRing`, `SpeakerButton`, `Stars`, icons).
6. All content is original. ta/te/mr content is flagged `needsReview: true`.
7. Untested thresholds are named constants with `// provisional: calibrate with teachers`.
8. Children see their own growth only. No ranks, no "top 1%".

---

## Phase 1: Landing page (do first)

**Problem** (`src/screens/Launch.tsx`): 8 equal stacked buttons, a class-setup form shown to everyone before they pick a role, reading-language dropdown showing codes (`kn`, `hi`), and demo toggle, reset, sample phrases and privacy text competing with the main actions.

**New order, top to bottom:**
1. **Header:** wordmark left, `LangSwitch` right, one-line promise below.
2. **"Who are you?"**: 3 large cards with icon, title and one line each:
   - **Teacher**: check reading, see who needs help
   - **Child and parent**: read, speak and practise at home
   - **School and district**: compare classes and schools
3. **One primary button:** 2-minute tour.
4. **Settings** (`<details>`, closed): demo mode, reset demo data, privacy, speech-engine note, install hint.

**Hubs.** Each card opens a hub listing only its own actions (check what hubs `9b320fa` already added and reuse them):
- Teacher: class, check, report, curriculum, content, benchmark
- Child and parent: home reading, self check, numbers, vocabulary, exam prep, speak (Phase 2)
- School and district: school, district, India map

**Moves:**
- Class setup appears in the Teacher hub the first time only, with an "Edit class" link after.
- Language options show native names: ಕನ್ನಡ, हिन्दी, English, தமிழ், తెలుగు, मराठी. Fix this wherever codes are shown.
- Sample voice phrases move to the check screen.
- Reset asks for confirmation.

**Visual rules:** one filled button per screen; one heading size plus two text sizes; a single spacing step (multiples of 8px); cards in 1 column at 360px and 3 columns from 768px; touch targets 48px or more.

**Keep:** existing `data-testid`s (`launch-tour`, `launch-teacher`, `class-setup`, `demo-toggle`, ...). Update `tour.tsx` and tests if an element moves.

**Done when:** at 360×740 the three role cards are visible without scrolling, there is no horizontal overflow at 360px or 1280px, the guided tour still runs, and Lighthouse accessibility stays 100.

---

## Phase 2: Speak (communication practice)

New route `#/speak`, screen `src/screens/Speak.tsx`, prompts in `src/content/speak.ts` (lazy), measures in `src/score/speaking.ts`.

**Flow:** pick activity → hear the prompt (tts) → talk (timer + live loudness) → **one praise and one tip** → play it back → try again.

**Activities (build in this order):**

| Grades | Activity | Time |
|---|---|---|
| 1-2 | Picture talk ("what do you see?"; pictures are original inline SVG) | 30 s |
| 1-3 | Listen and retell (use `retellScore`) | 45 s |
| 3-5 | Show and tell | 30 s |
| 4-6 | Role play: ask directions, visit a doctor, at the shop (app speaks its line, child replies) | 3 turns |
| 6-8 | Just A Minute | 60 s |
| 8-10 | Debate and mock interview, with a structure card: opening, reason, example, close | 90 s |

Start with 5 prompts per activity in en/hi/kn.

**Measures** (`speaking.ts`, from transcript words + timings + audio summary):
- talking time and longest pause
- words per minute
- different words used
- fillers (`countFillers`) and immediate repeats
- volume and pitch range (`scoreProsody`)
- target phrases used (role play), key ideas covered (retell)

**Feedback:** `feedback(measures, grade)` returns exactly one praise key and one tip key. Deterministic; test with 6 cases, including silence.

**Do not** score grammar, argument quality or pronunciation: that needs an AI model. For debate and interview, the child or teacher ticks the structure card. Live transcripts are approximate, so label scores "beta" and show nothing numeric to grades 1-3.

---

## Phase 3: Record and replay

1. Save each speaking turn with `saveClip`. Store only the measures in `localStorage`.
2. "Then and now": play the first clip of an activity next to the latest.
3. **Consent first:** before the first saved recording, show a parent/teacher consent screen (what is kept, where, how to delete). Without consent, play back once and discard. Add "delete my recordings".
4. Keep at most the first and the last 3 clips per child per activity; delete older ones with `deleteClip`.
5. Note in the UI that browser speech recognition may send audio to the browser vendor.

---

## Phase 4: Daily habit and bridge

1. **Daily prompt:** one 5-minute speaking prompt per day, picked deterministically from date and grade, with a streak. A missed day resets it quietly, with no guilt message.
2. **Home language to English:** say a sentence in the reading language, hear the English version (hand-written pairs, not machine translation), repeat it. 20 pairs each from kn and hi to start.
3. **Listening:** follow 2-3 step spoken instructions by tapping pictures.
4. **Pairs and groups:** turn-taking on one phone ("Ravi's turn"), each child's measures saved separately.
5. Add speaking to the child's weekly plan (`score/goals.ts`) and to the Student screen.

---

## Order and check

Phase 1 → 2 (picture talk and retell first) → 3 → 4.

After each phase: build, test, smoke all routes at 360px and 1280px, one line in README "What it does", commit.

## Out of scope

Backend, login, AI grading, paid APIs, new deps, real children's data, pushing or deploying.
