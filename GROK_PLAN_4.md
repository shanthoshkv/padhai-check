# Manch: plan 4 (public speaking for Class 11-12 and college), handoff to Grok Build

**Manch** (मंच, "the stage"). Tagline: **"Own the room."**
A sub-app inside Padhai Check for older students: Class 11-12, undergraduates, and freshers. It prepares them to speak in front of senior people: interview panels, placement HR, admission boards, investors, conference audiences, debates.

## 0. Read first

`GROK_PLAN.md`, `GROK_PLAN_2.md` and `GROK_PLAN_3.md` are earlier plans. Their work may already be in git. **Do not redo it.** Read the code before assuming anything is missing.

**App:** React 18, TypeScript, Vite, Tailwind, Vitest. Fully client-side: `localStorage` + IndexedDB. No server.

### Already built (reuse, do not rewrite)
| Need | Use |
|---|---|
| Live speech, timings, pitch frames | `startLive`, `holdTalk` (`speech/stt.ts`), `EarFrame`, `pitchRose` (`speech/capture.ts`) |
| Talk time, WPM, pauses, fillers, repeats, volume, pitch range | `measureSpeaking` (`score/speaking.ts`), `countFillers` (`score/filler.ts`), `scoreProsody` (`score/prosody.ts`) |
| Key ideas covered | `retellScore` (`score/retell.ts`), keyword match in `measureSpeaking` |
| Save, play, delete clips | `saveClip`, `loadClip`, `deleteClip` (`speech/audioStore.ts`) |
| App speaks a line | `speak` (`speech/tts.ts`) |
| Dictation input | `WisprField` (`ui.tsx`) |
| Daily streak | `dayKey`, `nextStreak`, `pickIndex` (`score/habit.ts`) |
| Then-and-now replay | `ThenNow` in `screens/Speak.tsx` (move to a shared spot if reused) |
| Share image | `shareCard` (`share.ts`) |
| Older-reader passages | `Passage.audience` `"teen" / "adult" / "college" / "pro"` |

### Rules
1. `npm run build && npm test` green before each commit. One commit per phase. **Do not push or deploy.**
2. The working tree has uncommitted changes that are not yours. **Stage files by explicit path only.** Never `git add -A`, never revert other files.
3. No new npm deps, no server, no accounts, no AI model, no paid API. Feedback is deterministic and measurable.
4. All Manch code lives in `src/manch/` (screens, `score.ts`, `content.ts`, `strings.ts`) plus one route line in `router.ts` and `App.tsx`. Lazy-loaded: the main JS bundle must not grow by more than 5 kB.
5. Strings in `src/manch/strings.ts` with hi and kn (`src/i18n.test.ts` must still pass). Practice content in English and Hindi first.
6. All content is original. Personas are **generic roles** ("Senior HR partner", "Admissions board member", "Seed investor"), never real people, companies, or exam bodies' names presented as official.
7. Untested thresholds are named constants with `// provisional: calibrate with real speakers`.
8. No ranks, no leaderboards, no "top 1%". Users compete with their own last attempt.
9. Do not score grammar, argument quality, accent, or confidence from the voice. Say so in the UI ("Manch measures how you speak, not what you think").

---

## Phase 1: Shell and profile

- Route `#/manch` and sub-routes (`#/manch/drill/:id`, `#/manch/panel/:id`, `#/manch/talk`, `#/manch/progress`).
- Entry: a fourth card on the landing page "Speak like a pro: Class 11 and up" → `#/manch`. Do not reorder the existing cards.
- **Own look:** dark "stage" theme scoped to `.manch` (deep navy background, warm spotlight gradient behind the mic button, one accent colour). CSS variables inside the scope only; do not change global styles.
- First-run profile (3 taps, stored as `db.manch.profile`):
  - **Stage:** Class 11-12 · Undergraduate · Fresher / early job
  - **Goal:** Job or placement interview · College admission interview · Civil-services-style interview board · Startup pitch · Debate or MUN · Seminar or conference talk
  - **Language:** English · Hindi
- Add `manch?: ManchState` to `DB` in `types.ts`, optional so old data still loads.

---

## Phase 2: Drills (the daily rep)

Each drill: a prompt card, optional 15 s prep timer, hold-to-talk or tap-to-talk, a time limit with a visible ring, then results.

| Drill | Time | Prompt source | Extra measure |
|---|---|---|---|
| **Elevator pitch** ("Tell me about yourself") | 30 / 60 s | fixed, by goal | finishes before the bell |
| **Just a Minute** (impromptu) | 60 s | random topic, 40 topics | no pause over 3 s |
| **PREP answer** (Point, Reason, Example, Point) | 60 s | opinion questions | signposts heard |
| **STAR story** (Situation, Task, Action, Result) | 90 s | behavioural questions | signposts heard |
| **Strong open, strong close** | 2 × 15 s | talk titles | first 5 s with no filler; last line not trailing off |
| **Power pause** | 45 s | short speech to read aloud with `/` pause marks | pauses landed at marks |

**Measures** in `manch/score.ts`, built on `measureSpeaking`:
- pace band (provisional 120-160 WPM conversational English)
- fillers per minute, and hedges per minute ("I think", "kind of", "sort of", "basically", "like", "actually"; Hindi list too)
- upspeak: share of statement ends with rising pitch (`pitchRose` on frames before each long pause)
- deliberate pauses (0.5-2 s) vs dead air (> 3 s)
- signposts heard ("firstly", "for example", "the result was", "to sum up"; per structure)
- strong start: no filler or hedge in the first 5 s
- time discipline: finished within ±10% of the limit

**Feedback:** `coach(measures, drill)` returns exactly **one win, one fix, one next rep** ("Try again with no 'basically'"). Deterministic. Tests: silence, all fillers, perfect run, over time, upspeak-heavy, Hindi input.

---

## Phase 3: The Panel (signature feature)

A simulated interview room. The app **speaks** each question with `speak`, the user answers aloud.

- **Rooms** by goal: Placement HR panel, Admission board, Civil-services-style board, Investor pitch Q&A, Conference Q&A. Each room: 3 generic personas with a name card, a role, and a style (warm, neutral, tough).
- **Session:** 5 questions, 60-90 s each. Question bank of at least 25 per room, original.
- **Follow-ups without AI:** each question has `keys[]` and up to 2 follow-ups. If the answer missed a key, the panel asks the follow-up tied to it ("You mentioned a team. What did *you* do?"). Pure function `nextQuestion(room, history, measures)`, tested.
- **Pressure mode** (toggle): the tough persona interrupts at a random 40-60% point with a short challenge ("Be specific."), and the timer is stricter. The user must recover; measure time to restart speaking.
- Mic stops while the app speaks (`speechSynthesis.cancel()` on hold, ignore input while speaking) so the app never hears itself.
- **Debrief screen:** per-question strip (time used, fillers, structure hit), one overall win and one fix, replay any answer.

---

## Phase 4: Talk rehearsal (prepared speeches)

- User dictates or pastes a script with `WisprField`, or just key points.
- App splits it into sections (blank lines or `##`), estimates speaking time at 140 WPM.
- **Teleprompter** with large text and auto-scroll tied to the live transcript (reuse the follow-along logic from `readalong.tsx` if it fits). Option to hide the text and show only key points.
- After the run: points covered (keyword match per section), time per section vs plan, sections rushed (> 170 WPM) or dragged.
- Q&A add-on: 3 audience questions generated from the script's own key words (template-based, no AI).

---

## Phase 5: Progress, replay and the ladder

- **Then and now:** first and latest clip of each drill side by side (reuse `ThenNow`).
- **Personal bests:** lowest fillers per minute, longest clean run, best time discipline. Only the user's own numbers.
- **The ladder of rooms** (the hook): Classroom → Seminar hall → Placement panel → Boardroom → Main stage. A room unlocks after 5 reps in the one below that meet provisional thresholds. A short badge animation (CSS only) on unlock.
- **Streak:** one rep a day, `nextStreak`. A missed day restarts quietly; no guilt message.
- **Share card:** `shareCard` with the room reached and one personal best. No transcript or audio in the share.

---

## Phase 6: Mentor mode (teacher, professor, placement cell)

- "Score me" link: the user plays a saved answer to a mentor in person; mentor taps a 4-point rubric (clarity, structure, presence, answer to the question) plus one voice note. Stored beside the machine measures and shown separately, labelled "Mentor".
- Printable one-page **practice log** (last 10 reps, trends) for a placement cell or teacher. Reuse `PrintSheets.tsx` style.

---

## Phase 7: Optional camera rehearsal (last, behind a toggle)

- Record video locally with `MediaRecorder` for self-review only: "watch yourself" with no analysis.
- Off by default. Consent screen first; for Class 11-12 add "ask a parent or teacher". Store at most the last 3 videos, with a delete-all button.
- Do not analyse face, eye contact or posture (needs a model). Show a self-check list instead: looked up, hands visible, smiled at start.

---

## Privacy (all phases)
- Audio and video stay on the device. One-screen consent before the first saved recording, with what is kept, where, and how to delete.
- Note in the UI that browser speech recognition may send audio to the browser vendor.
- "Delete all my Manch data" in settings.

## Done means
1. A new user picks a stage and goal, does one drill and one panel session, and sees a debrief, all within 5 minutes.
2. `npm run build && npm test` green; main bundle within the size rule.
3. Browser walk-through at 360 px and 1280 px, no console errors, no overflow, Manch theme does not leak into other screens.
4. Report what was not tested: real microphone, Hindi recognition accuracy, real users.
