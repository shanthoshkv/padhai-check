import { describe, expect, it } from "vitest";
import { JAM, ROOMS } from "./content";
import { parseHash } from "../router";
import {
  audienceQuestions,
  bumpStreak,
  coach,
  interruptAt,
  isGoodRep,
  ladderIndex,
  nextQuestion,
  pauseMarks,
  scoreTurn,
  splitScript,
  wordsFromTyping,
  type ManchFrame,
  type TimedWord,
} from "./score";
import { mt } from "./strings";

function span(count: number, seconds: number, word: (index: number) => string = (index) => `idea${index}`): TimedWord[] {
  const step = seconds / Math.max(1, count);
  return Array.from({ length: count }, (_, index) => {
    const start = index * step;
    const end = index === count - 1 ? seconds : start + Math.max(0.05, step * 0.45);
    return { text: word(index), start, end };
  });
}

describe("manch coach", () => {
  it("names silence", () => {
    const note = coach(scoreTurn({ words: [], lang: "en", limitSec: 30, drill: "elevator" }), "elevator");
    expect(note).toMatchObject({ win: "You took the stage", fix: "We heard silence", next: "Try again and say one clear sentence" });
  });

  it("names a turn that is only fillers", () => {
    const measures = scoreTurn({ words: span(16, 8, () => "basically"), lang: "en", limitSec: 8, drill: "elevator" });
    const note = coach(measures, "elevator");
    expect(measures.topWord).toBe("basically");
    expect(note.fix).toBe("Fillers crowded out the point");
    expect(note.next).toBe("Try again with no '{word}'");
    expect(note.word).toBe("basically");
  });

  it("praises a clean pace inside the time", () => {
    const measures = scoreTurn({ words: span(72, 30), lang: "en", limitSec: 30, drill: "jam" });
    const note = coach(measures, "jam");
    expect(measures.wpm).toBeGreaterThanOrEqual(120);
    expect(measures.wpm).toBeLessThanOrEqual(160);
    expect(measures.timeOk).toBe(true);
    expect(note.win).toBe("Pace, pauses and a clean start");
    expect(isGoodRep(measures)).toBe(true);
  });

  it("names a turn that runs past the bell", () => {
    const note = coach(scoreTurn({ words: span(20, 40), lang: "en", limitSec: 30, drill: "elevator" }), "elevator");
    expect(note.fix).toBe("You ran past the bell");
  });

  it("names upspeak when pitch rises into the boundary", () => {
    const words: TimedWord[] = [
      ...span(6, 8),
      { text: "close", start: 9.2, end: 10 },
    ];
    const frames: ManchFrame[] = [100, 100, 102, 104, 150, 160, 170, 180].map((f0, index) => ({
      t: 9.35 + index * 0.08,
      rms: 0.2,
      f0,
    }));
    const note = coach(scoreTurn({ words, frames, lang: "en", limitSec: 10, drill: "elevator" }), "elevator");
    expect(note.fix).toBe("Sentences rose at the end");
  });

  it("names Hindi hedges and translates the coach lines", () => {
    const text = "मुझे लगता है शायद जैसे असल में मुझे लगता है शायद जैसे असल में";
    const measures = scoreTurn({ words: span(text.split(" ").length, 8, (index) => text.split(" ")[index]), lang: "hi", limitSec: 8, drill: "elevator" });
    const note = coach(measures, "elevator");
    expect(measures.hedges).toBeGreaterThan(0);
    expect(note.fix).toBe("Fillers crowded out the point");
    for (const key of [note.win, note.fix, note.next]) {
      expect(mt("hi", key, { word: note.word })).not.toBe(key);
      expect(mt("kn", key, { word: note.word })).not.toBe(key);
    }
  });
});

describe("manch panel and ladder", () => {
  const placement = ROOMS[0].questions;

  it("keeps 25 questions in every room and 40 jam topics", () => {
    expect(JAM.length).toBeGreaterThanOrEqual(40);
    for (const room of ROOMS) expect(room.questions.length).toBeGreaterThanOrEqual(25);
    expect(placement[0].follow[0].en).toBe("You mentioned a team. What did you do?");
  });

  it("follows a missed key, then moves on, and stops at five", () => {
    expect(nextQuestion(placement, [], "en")?.id).toBe("hr1");
    const hit = nextQuestion(placement, [{ qid: "hr1", heard: "our team and i did the work" }], "en");
    expect(hit?.id).toBe("hr2");
    const follow = nextQuestion(placement, [{ qid: "hr1", heard: "we worked hard" }], "en");
    expect(follow?.id).toBe("hr1::team");
    expect(follow?.en).toBe("You mentioned a team. What did you do?");
    const again = nextQuestion(placement, [
      { qid: "hr1", heard: "we worked hard" },
      { qid: "hr1::team", heard: "i did the notes" },
    ], "en");
    expect(again?.id).toBe("hr2");
    expect(nextQuestion(placement, [
      { qid: "hr1", heard: "team" },
      { qid: "hr2", heard: "deadline" },
      { qid: "hr3", heard: "mistake" },
      { qid: "hr4", heard: "disagree" },
      { qid: "hr5", heard: "learned" },
    ], "en")).toBeNull();
  });

  it("opens the next room after five good reps", () => {
    const good = (room: string, n: number) => Array.from({ length: n }, () => ({ room, good: true }));
    expect(ladderIndex(good("classroom", 4))).toBe(0);
    expect(ladderIndex(good("classroom", 5))).toBe(1);
    expect(ladderIndex([...good("classroom", 5), ...good("seminar", 5)])).toBe(2);
  });

  it("moves the streak with the calendar", () => {
    expect(bumpStreak({ day: "2026-12-11", n: 3 }, "2026-12-12")).toEqual({ day: "2026-12-12", n: 4 });
    expect(bumpStreak({ day: "2026-12-10", n: 3 }, "2026-12-12")).toEqual({ day: "2026-12-12", n: 1 });
    expect(bumpStreak({ day: "2026-12-12", n: 3 }, "2026-12-12")).toEqual({ day: "2026-12-12", n: 3 });
  });
});

describe("manch talk timing", () => {
  it("splits a script and writes three questions", () => {
    const sections = splitScript("## Opening\nHello room\n\n## Close\nThank you all");
    expect(sections.map((section) => section.title)).toEqual(["Opening", "Close"]);
    expect(audienceQuestions("library hours matter to students", "en")).toHaveLength(3);
  });

  it("interrupts inside the middle of the limit", () => {
    expect(interruptAt(60, 0)).toBeCloseTo(24);
    expect(interruptAt(60, 1)).toBeCloseTo(36);
  });

  it("turns a slash into a pause", () => {
    expect(pauseMarks("a / b / c")).toBe(2);
    const words = wordsFromTyping("hello / world");
    expect(words[1].start - words[0].end).toBeGreaterThanOrEqual(0.5);
  });

  it("routes the manch hash", () => {
    expect(parseHash("#/manch")).toEqual({ name: "manch", rest: "" });
    expect(parseHash("#/manch/drill/elevator")).toEqual({ name: "manch", rest: "drill/elevator" });
  });
});
