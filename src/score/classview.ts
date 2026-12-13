import type { Attempt, Student, Visit, VoiceNote } from "../types";
import { soundKey } from "./syllables";

const WEEK = 7 * 86400000;

export interface Need {
  student: Student;
  rank: number;
  reason: string;
}

export function visitedToday(visits: Visit[], studentId: string, now = Date.now()): boolean {
  const day = new Date(now).toDateString();
  return visits.some((visit) => visit.studentId === studentId && new Date(visit.at).toDateString() === day);
}

export function whoNeedsMe(
  students: Student[],
  attempts: Attempt[],
  now = Date.now(),
  visits: Visit[] = [],
  absences: Visit[] = [],
): Need[] {
  const rows = students.map((student) => {
    const mine = attempts
      .filter((attempt) => attempt.studentId === student.id && !attempt.unclear && attempt.source !== "practice")
      .sort((a, b) => +new Date(b.at) - +new Date(a.at));
    const latest = mine[0];
    const previous = mine[1];
    const age = latest ? now - +new Date(latest.at) : Number.POSITIVE_INFINITY;
    let rank = 4;
    let reason = "Steady this week";
    if (age > WEEK) {
      rank = 0;
      reason = "No check in 7 days";
    } else if (latest?.diagnosis === "decoding") {
      rank = 1;
      reason = "Sounds";
    } else if (latest?.diagnosis === "comprehension") {
      rank = 2;
      reason = "Meaning";
    } else if (latest && previous && latest.wcpm + 1 < previous.wcpm) {
      rank = 3;
      reason = "Reading got slower";
    }
    return { student, rank, reason, age };
  });
  return rows
    .filter(
      (row) =>
        row.rank < 4 &&
        !visitedToday(visits, row.student.id, now) &&
        !visitedToday(absences, row.student.id, now),
    )
    .sort((a, b) => a.rank - b.rank || b.age - a.age || a.student.id.localeCompare(b.student.id))
    .slice(0, 4)
    .map(({ age: _age, ...row }) => row); // longest-unheard first within a rank
}

export function needLine(needs: Need[]): string {
  const count = needs.length;
  const missed = needs.filter((row) => row.rank === 0).length;
  const head =
    count === 0 ? "No one needs you today." : count === 1 ? "1 child needs you today." : `${count} children need you today.`;
  if (missed === 0) return head;
  const tail = missed === 1 ? "1 was not heard this week." : `${missed} were not heard this week.`;
  return `${head} ${tail}`;
}

export function trend(attempts: Attempt[], studentId: string): number[] {
  return attempts
    .filter((attempt) => attempt.studentId === studentId && !attempt.unclear)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at))
    .slice(-4)
    .map((attempt) => Math.round(attempt.wcpm));
}

export interface HeatCell {
  sound: string;
  count: number;
  studentIds: string[];
}

export function heatmap(students: Student[], attempts: Attempt[], notes: VoiceNote[]): HeatCell[] {
  const map = new Map<string, Set<string>>();
  const add = (sound: string, id: string) => {
    const key = sound.trim();
    if (!key) return;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(id);
  };
  for (const student of students) {
    for (const sound of student.problemSounds) add(sound, student.id);
  }
  for (const note of notes) {
    for (const sound of note.sounds) add(sound, note.studentId);
  }
  for (const attempt of attempts) {
    if (attempt.unclear) continue;
    for (const token of attempt.alignment) {
      if (token.status === "substituted") add(soundKey(token.word), attempt.studentId);
    }
  }
  return [...map.entries()]
    .map(([sound, ids]) => ({ sound, count: ids.size, studentIds: [...ids] }))
    .sort((a, b) => b.count - a.count || a.sound.localeCompare(b.sound))
    .slice(0, 12);
}
