# Padhai Check: next-phase plan (handoff to Grok Build)

## 0. Read first

**App:** voice-first reading assessment for Indian government schools. Child reads aloud, app scores accuracy, WCPM, pauses, diagnosis. Six reading languages (kn, hi, en, ta, te, mr). UI toggle en/hi/kn. Fully client-side: no server, no accounts, data in `localStorage` + IndexedDB. Live: https://padhai-check.vercel.app

**Stack:** React 18, TypeScript, Vite, Tailwind, Vitest. No other runtime deps (only `@fontsource/*`). Keep it that way.

**Commands:** `npm test` (113 pass at handoff), `npm run build` (runs `tsc --noEmit` first), `npm run eval`.

**State at handoff:** branch `main`, 5 local commits not pushed, prod deploy not done. Do **not** push or deploy. The owner does that.

### Hard rules for every phase
1. Build and tests stay green: `npm run build && npm test` before each commit. One commit per phase step.
2. No new npm dependencies. Charts are SVG by hand (see `src/chart.tsx`). Pitch detection already exists (`src/speech/capture.ts`).
3. No server, no accounts, no real child data. Demo data stays synthetic and deterministic (`src/synth.ts`, fixed seed).
4. New UI strings go in `src/strings/<feature>.ts` (merged into the i18n dictionary). `src/i18n.test.ts` fails on untranslated `t()` strings, so add hi and kn for each one.
5. Reuse before writing. Existing helpers to know:
   - `src/score/diagnose.ts`: `scoreReading`, `moveLevel`, `isFunctionWord`
   - `src/score/curriculum.ts`: `suggestNext`
   - `src/score/aser.ts`: `nipunTarget(grade)`, ASER levels
   - `src/score/fluency.ts`: hesitations, reading style, span
   - `src/score/punctuation.ts`: pause at punctuation (`pauseHit`)
   - `src/score/syllables.ts`: akshara/syllable counting
   - `src/score/passport.ts`: milestones/badges
   - `src/score/generate.ts`: practice passage generation
   - `src/speech/capture.ts`: `rms`, `fundamentalHz`, `pitchRose`, `openEar`, `sampleNoise`
   - `src/speech/tts.ts`: speech synthesis
   - `src/screens/PrintSheets.tsx`: printable sheets
6. Pure scoring logic goes in `src/score/*.ts` with one small `*.test.ts` next to it. Screens stay thin.
7. Any threshold not taken from a cited source gets a `// provisional: calibrate with teachers` comment and a named constant.
8. All new content (passages, questions, word lists) is **original**. Never copy textbook passages or past exam papers. Tamil, Telugu and Marathi content is flagged `needsReview: true` for a native teacher.
9. Mobile first: test at 360px and 1280px. Low-end Android is the real device.
10. Do not market "top 1%" or rank to children. Show each child their own growth. Rank and percentile views are for teachers only and anonymised beyond the class.

---

## Phase 1: Grade ladder (Classes 1-10) and difficulty that rises with grade

**Today:** grades 1-5 only (`Passage.grade`, `ClassMeta.grade`). NIPUN targets for grades 1-3 only (`aser.ts`). Five ASER levels, top is `story`. Seed assigns grade from level (`seed.ts:141`).

**Goal:** a class can be Grade 1-10, and passages, targets and next-step suggestions follow the grade.

1. **Difficulty metric.** New `src/score/difficulty.ts`:
   - `difficulty(p: Passage)` returns `{ words, aksharasPerWord, wordsPerSentence, longWordRatio, rareWordRatio }`. Use `syllables.ts` for aksharas. "Rare" = not in a small per-language common-word list (500 words is enough to start).
   - `estimateGrade(p): number` is a weighted sum mapped to 1-10.
   - Test: a hand-written grade-1, grade-4 and grade-8 passage per language sort in order.
2. **Grade targets.** Extend `aser.ts`:
   - `gradeTarget(grade, lang)` returns `{ wcpm, accuracy: 0.95, comprehension: 0.8 }`.
   - English: take spring 50th-percentile ORF norms from Hasbrouck & Tindal (2017) and cite them in a comment.
   - Indic languages: keep NIPUN for 1-3. For 4-10, add provisional values in one constant table. Akshara-based scripts read fewer "words" per minute than English, so do not reuse English numbers.
3. **Passage genre, not more levels.** Do not add to the `Level` union, which ripples through `BENCHMARK`, `LEVEL_NAME`, `listenSeconds` and ASER. Add `Passage.genre?: "narrative" | "expository" | "poem" | "dialogue"` and `Passage.glossary?` (Phase 3). For grades 4 and up, use `level: "story"` plus `grade` plus `genre`.
4. **Content.** Grades 4-8, languages en/hi/kn first: 2 passages per grade per language (1 narrative, 1 expository on science or social science), so 30 passages. Each gets 3 questions: literal, inferential, word meaning in context. Grades 9-10 and ta/te/mr come in a second pass. Put them in a new `src/content/graded.ts` and register them where `seed.ts` builds passages. Lazy-load if the main chunk grows over 20 kB.
5. **Adaptive step.** In `curriculum.ts` `suggestNext`:
   - Step up a grade after 2 consecutive checks that meet all three targets.
   - Step down after 2 checks below 90% accuracy.
   - Otherwise stay at the same grade and switch genre.
   - Test this with 6 cases.
6. **UI.** Class setup (`Launch.tsx`) gets a grade picker for 1-10. Result and Student screens show "Grade N target: X WCPM" via `gradeTarget`.

**Done when:** a Grade 7 class gets Grade 7 passages and targets, and the next-step suggestion moves a strong reader to Grade 8 text.

---

## Phase 2: Expression (pitch/melody, volume, pace, phrasing)

**Today:** `openEar` collects `frames {t, rms}` and an **untimestamped** `pitches[]`. `Attempt.pitch` is only `rose|flat|none`. Punctuation pauses and hesitations are already scored.

**Bugs to fix first** (all in `src/speech/capture.ts`):
- `fundamentalHz` caps at 400 Hz (`minLag = sampleRate/400`). Children's voices often run 250-450+ Hz. Raise the cap to 600 Hz.
- `getUserMedia` uses `autoGainControl: true`. AGC flattens loudness, so volume scoring is meaningless with it on. Use `autoGainControl: false` for the scoring stream and keep noise suppression.
- Store pitch **with time**. Change `pitches: number[]` to frames `{ t, rms, f0: number | null }` so pitch can be mapped to words and sentences through the alignment timings.

**Scoring module.** New `src/score/prosody.ts`, pure functions over `{t, rms, f0}[]` plus `AlignedToken[]`:

| Dimension | Measure | Notes |
|---|---|---|
| Melody / pitch | F0 range in semitones (p90 vs p10 of voiced frames) per sentence | Below about 2 semitones = monotone (provisional) |
| Question intonation | share of `?` sentences whose last word rises (reuse `pitchRose` logic) | already partly in `token.pitchRise` |
| Statement fall | share of `.` sentences ending lower than they started | |
| Volume | median voiced RMS in dB above the noise floor (`sampleNoise`) | flag "too soft" below a provisional dB margin |
| Volume steadiness | change across sentences; "trails off" if the last third is more than 6 dB quieter | |
| Pace | WCPM against `gradeTarget`; per-sentence rate variability | flag "racing" above 1.4 times the target |
| Phrasing | existing `pauseHit` ratio + `hesitations` | reuse, do not recompute |

- Map these to the **Multidimensional Fluency Scale** (Rasinski: Expression & Volume, Phrasing, Smoothness, Pace; 1-4 each, total 4-16). Cite it in a comment.
- Save `Attempt.prosody?: { mfs: {expr, phrasing, smooth, pace}, semitoneRange, qRise, volumeDb, trailsOff }`. Save the summary only, never the frame track (storage budget).
- Add a teacher override per dimension, stored like `teacherStatus`, so the Benchmark screen can report agreement.
- Demo mode: produce deterministic plausible frame tracks in `src/score/demos.ts` so the demo shows the feature.
- Tests:
  - flat F0 gives monotone
  - a rising tail at `?` counts as a question rise
  - a quiet last third gives `trailsOff`
  - a 300-450 Hz sine is detected (proves the cap fix)

**UI:**
- Result screen: an "Expression" card with 4 small bars and **one** tip in the child's language (for example "Your voice went up at 1 of 3 questions").
- **Echo reading** practice mode in `Practice.tsx`: `tts.ts` reads one sentence, the child repeats it, then an SVG sparkline shows the model pitch line next to the child's (normalised to semitones). Show a score only to the teacher. The child sees "closer / try again".
- **Live loudness meter** while reading. Reuse the RMS frames already flowing, and show a "speak a little louder" nudge after 3 s below the floor.
- **Poem genre** passages (Phase 1) are the main expression practice material.

**Be honest in the UI:** browser pitch tracking is approximate. Label it "Expression (beta)" until teacher agreement is measured on Benchmark.

---

## Phase 3: Vocabulary

1. **Data.**
   - `Passage.glossary?: { word, meaning, meaningEn? }[]` for 3-6 words in each graded passage.
   - Per-grade **Tier 2** (academic, cross-subject) word lists: 30 words per grade per language for en/hi/kn to start, in `src/content/vocab.ts`.
   - Each student gets a word bank from (a) glossary words of passages they read and (b) content words they misread: alignment `substituted` or `skipped`, excluding `isFunctionWord`.
2. **Spaced repetition.** New `src/score/srs.ts`:
   - Leitner boxes 1-5 with intervals of 1, 2, 4, 8 and 16 days.
   - `review(card, correct, today)` returns the updated card.
   - `due(cards, today)` returns the cards to review.
   - Add one test file.
3. **Practice modes** (in `Practice.tsx`, one session is about 5 minutes):
   - **Say it:** read the word aloud, scored with the existing alignment.
   - **Meaning:** choose 1 of 3 meanings (distractors come from the same grade list).
   - **Use it:** say a sentence with the word; pass if STT hears it.
   - **Context clue:** the word sits in a new sentence, and the child picks its meaning.
4. **Progress.** Add "words mastered" (box 5) to `passport.ts` milestones and "N new words this week" to the parent link payload (keep the link small: send counts, not lists).

---

## Phase 4: Competitive exam prep (government school Classes 5-10)

**Scope:** the **language, reading and mental-ability** parts only. They fit a reading app, and Numeracy already exists for maths.

**Target exams** (verify the current pattern and status on official sites before writing items, and cite the URL in the item file header):
- **JNVST**: Navodaya entry, taken in Class 5 (mental ability, arithmetic, language test).
- **NMMS**: Class 8 (MAT + SAT).
- **AISSEE**: Sainik School, Class 6 and 9 entry.
- State scholarship and talent exams (Karnataka first, since demo data is Bengaluru).
- **NTSE**: check whether it is still suspended before adding it.

**Model.** New `src/prep/types.ts`:
```ts
interface PrepItem {
  id: string; exam: string; section: string; skill: string;
  grade: number; lang: Lang; stem: string; options: string[];
  answer: number; explanation: string; needsReview?: boolean;
}
```
Skills to cover: reading comprehension, synonyms and antonyms, word analogies, odd one out, sentence completion, letter and word series, coding-decoding, figure-free verbal reasoning.

**Content:**
- 40 original items per exam per language for en/hi/kn, in `src/prep/items/<exam>.<lang>.ts`, lazy-loaded per exam.
- Test: ids are unique, `answer` is a valid option index, no empty explanation, every lang is valid.

**Screen.** New route `#/prep` in `router.ts`. The flow is pick exam, then section, then one of:
- **Practice:** 10 items, untimed, explanation after each answer.
- **Timed set:** the exam's real time per question.
- **Mock:** a full section, with a printable OMR-style answer sheet (reuse `PrintSheets.tsx`).
- **Read the question to me:** `tts.ts` reads the stem and options, so weak readers are not shut out of reasoning practice.

**Scoring:**
- Per-skill accuracy and median time per item.
- "Weakest skill" drill picks the next 10 items from the weakest skill.
- Teacher view: class x skill heatmap (reuse the existing problem-sound heatmap component).

**No claims** of selection, rank or "guaranteed". The copy says "practice".

---

## Phase 5: Per-child growth path (the honest "top 1%" plan)

1. **Goal ladder** per child, computed in `src/score/goals.ts`. Next milestones:
   - grade-target WCPM
   - expression MFS of 12/16 or more
   - comprehension of 80% or more
   - 200 words mastered
   - prep accuracy of 70% or more on the weakest skill
2. **Weekly plan.** `weeklyPlan(student, db)` gives 3 sessions of about 10 minutes. It picks from reading, vocab, echo reading and prep, weighted by the child's weakest dimension. Make it deterministic and test it.
3. **Teacher-only stretch list:** children who meet all grade targets get the next grade's passages and prep sets. This is how strong readers in government schools get pushed further.
4. **Growth over rank:** show "grew X WCPM this term" against the class median growth. Leave out a public leaderboard.

---

## Phase 6: UI/UX

Do these alongside the phases above. Each one is small.

1. **Navigation:** 21+ routes is a lot. Group them into 3 hubs (Teacher, Child & Parent, School & District) with a bottom tab bar on mobile and the same groups on desktop.
2. **First run:** a 3-step setup in `Launch.tsx` (class name, grade 1-10, reading language) before the demo data choice.
3. **Child screens:**
   - touch targets of 48 px or more
   - one action per screen
   - every instruction has a speaker button (tts)
   - pictures over text for grades 1-2
4. **Result hierarchy:** one headline (level plus next step), then details folded under "More".
5. **Error states:**
   - mic denied: show how to allow it
   - not Chrome or Edge: say live mode needs Chrome
   - offline: STT is unavailable, demo mode still works
   - storage nearly full: already exists, check it is visible on mobile
6. **Accessibility:**
   - respect `prefers-reduced-motion`
   - visible focus rings
   - `aria-live` on score results
   - text-size toggle (A / A+ / A++)
   - high-contrast toggle for outdoor phone use
   - keep Lighthouse a11y at 100
7. **Live feedback:** loudness meter and word highlight during reading (Phase 2 meter).
8. **Celebrate:** level-up and badge moments with a short animation and sound, plus `navigator.vibrate(50)` where supported. Skip all of it under reduced motion.
9. **Teacher speed:**
   - desktop keyboard shortcuts (N = next child, A = absent, R = re-check)
   - whole-class mode resumes where it stopped after a reload
10. **Performance budget:**
    - main JS stays at or below 360 kB raw (351 kB now)
    - new content and prep items are lazy chunks
    - Lighthouse mobile perf stays at 90 or above
    - test with 4x CPU throttle at 360 px

**Done when:** a Playwright smoke run of all routes at 360 px and 1280 px has no overflow and no console errors, and the Lighthouse numbers hold.

---

## Suggested order

1. Phase 2 capture fixes (F0 cap, AGC, timestamped pitch). Small, and everything else depends on them.
2. Phase 1 (grade ladder).
3. Phase 2 rest (prosody scoring + UI).
4. Phase 3 (vocab).
5. Phase 6 items 1-6.
6. Phase 4 (prep; biggest content effort).
7. Phase 5 + Phase 6 rest.

After each phase: `npm run build && npm test`, a short note in README "What it does", and a commit. Do not push.

## Out of scope

Backend or sync, login, APAAR ID, real child recordings, paid APIs, ML model downloads, new npm deps, translating the UI chrome beyond en/hi/kn.
