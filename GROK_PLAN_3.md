# Padhai Check: plan 3 ("Five a Day" teacher workflow), handoff to Grok Build

## 0. Read first

`GROK_PLAN.md` and `GROK_PLAN_2.md` are earlier plans and their work is in git. **Do not redo it.** Read the code before assuming anything is missing.

**App:** voice-first reading assessment for Indian government schools. React 18, TypeScript, Vite, Tailwind, Vitest. Fully client-side: `localStorage` + IndexedDB. Reading languages kn, hi, en, ta, te, mr.

**Problem:** one teacher, about 40 children, a noisy room, no spare hour. Checking the whole class in one go does not happen.

**Goal:** the app picks 5 children a day. One "Next" button carries the teacher through the day. With 40 children everyone is heard every 8 school days.

### Already built (reuse, do not rewrite)
| Need | Use |
|---|---|
| One child after another | `score/bulk.ts`, `bulk=1` flow in `screens/Assess.tsx` |
| Absent today | `addAbsence` (`storage.ts`), `visitedToday` (`score/classview.ts`) |
| Who needs help | `whoNeedsMe` (`score/classview.ts`), `earlyWarnings` (`score/warning.ts`) |
| Groups, lesson steps, pairs | `groupByNeed`, `PLAN`, `pairReaders` (`score/groups.ts`) |
| Word correction, voice note | `screens/TeacherCard.tsx`, `WisprField`, `tagSounds`, `addNote` |
| Parent message | `parentHash`, `parentTip` (`parentlink.ts`), `shareCard` (`share.ts`) |
| Day keys and streak | `dayKey`, `nextStreak` (`score/habit.ts`) |
| Spoken output | `speak` (`speech/tts.ts`) |

### Rules
1. `npm run build && npm test` green before each commit. One commit per phase. **Do not push or deploy.**
2. The working tree has uncommitted changes that are not yours (`public/geo/districts/*`, `src/index.css`, `src/score/indiaMap.ts`, `src/status.tsx`, `src/strings/plan.ts`, and others). **Stage files by explicit path only.** Never `git add -A`, never revert them. If a phase must touch one of these files, stop and say so.
3. No new npm deps, no server, no accounts, no AI model, no real child data. Demo data stays synthetic and deterministic.
4. New UI strings go in `src/strings/day.ts` with hi and kn (`src/i18n.test.ts` fails otherwise).
5. Pure logic goes in `src/score/day.ts` with `day.test.ts`. Screens stay thin. New screens are lazy chunks; main JS stays at or below 360 kB.
6. No ranks. Never show "weak" or "slow" on a screen a child can see. No red warnings for a missed day.
7. The teacher has the final say over every machine result.

---

## Phase 1: Today's Five (do first)

`pickToday(db, day, size = 5): Student[]` in `score/day.ts`.

- Exclude children marked absent today.
- Priority order:
  1. never checked
  2. flagged by `earlyWarnings`
  3. absent on the last school day
  4. longest time since last check (`source !== "practice"` and not `unclear`)
- Ties break by class roll order. Same input and day gives the same five.
- The list stays fixed for the day: a child who finishes stays on it, marked done. Only an absence pulls in a replacement.
- "Done" means a clear check exists today. An unclear check does not count.

**UI:** a card at the top of `screens/Dashboard.tsx`: five names, a 0/5 ring, one big **Start** / **Next** button, and "Absent" per child. Keep "Check whole class" below it.

**Tests:** new class, class of 3, all absent, a child turning absent mid-day, stable order, unclear check.

---

## Phase 2: Tap, read, next

- New `day=1` mode beside `bulk=1` in `Assess.tsx`. Same machinery, but it walks today's five.
- Between children show a handoff screen: large name and initials, "Pass the phone to Meena", one **Start** button. No photos.
- Do not auto-start the microphone for the next child. A tap starts it.
- The child's result screen shows their own encouragement only: no level name, no WCPM.
- "Stop for now" returns to the dashboard with progress kept.
- After the fifth child, return to the dashboard with a "Review 5" button.

---

## Phase 3: One Listen (quick review)

New lazy screen `#/listen`: today's checks, one child per card.

- Show the level and up to 3 doubtful words, chosen by `doubtful(attempt)`: not `correct`, ranked by lowest word confidence, then hesitation. `AlignedToken` has no confidence: match `attempt.words` on `start`; older attempts have words dropped, so fall back to hesitation order.
- Tapping a word plays only that slice of the saved clip (`start` - 0.3 s to `end` + 0.3 s). No clip or no timing: hide the play control.
- ✓ (heard it) or ✗ sets `teacherStatus`, then recount with `recount(..., effective)` as `TeacherCard.tsx` does.
- One `WisprField` for a voice note, saved with `addNote`.
- "Next child" and "Open full card" (`#/result/:id`).
- **Do not set `attempt.reviewed`.** That flag means every word was checked and feeds calibration. Use a separate optional `quickChecked?: boolean`.

---

## Phase 4: Three Mats (group time)

- `matsFor(db)`: put children into up to 3 groups from `groupByNeed` (merge the two smallest if there are 4). Children with no check go in the smallest group.
- Friendly names (Parrots, Tigers, Elephants) assigned so that no name always means the same need: rotate by week.
- Full-screen card per group, readable from across a room: animal, names, the three steps from `PLAN`, one practice button.
- Teacher-only line shows the need (decoding, speed and so on). A "children view" toggle hides it.
- Suggest a mat leader from `pairReaders`.

---

## Phase 5: One Good News (home)

- For each child done today, build one message: one specific win (more words than last time, a level up, or "read today") plus `parentTip`. `goodNews(db, studentId)` in `score/day.ts`, tested with first check, improvement, and drop. A drop never appears in the message.
- Queue screen: preview, edit, **Send** (`navigator.share`, falling back to a `wa.me` link and then copy) with the `parentHash` link, **Skip**.
- Nothing is sent without a tap per child. No phone numbers are stored.
- Message in the child's reading language; English fallback if no string exists.

---

## Phase 6: Friday and the catchy bits

- **Who moved up:** children whose level rose this week, with a star. Children who did not move are not listed or counted.
- **Reading tree:** inline SVG on the dashboard, one leaf per completed day-check, class total only, resets each school year (June). No per-child leaves.
- **Head teacher page:** one printable sheet (checked this week, level spread, moved up) reusing `screens/PrintSheets.tsx` or `Report.tsx`.

---

## Phase 7: Spoken replies (small)

In `commandbar.tsx`, after a safe command auto-runs, speak its label with `speak` when the UI language is one of the reading languages (`lang in SPEECH_TAG`). Call `speechSynthesis.cancel()` when hold-to-talk starts, so the app does not hear itself.

---

## Done means
1. A teacher can go from dashboard to 5 checks, review, groups and messages using only "Next"-style buttons.
2. `npm run build && npm test` green.
3. Browser walk-through at 360 px and 1280 px in demo mode, with no console errors and no overflow.
4. Report what was not tested: real microphone, noisy room, real teacher.
