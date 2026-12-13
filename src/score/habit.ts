export function dayKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function pickIndex(day: string, grade: number, count: number): number {
  if (!count) return 0;
  const sum = day.split("-").reduce((total, part) => total + Number(part), grade);
  return sum % count;
}

/** A missed day starts again at 1. Callers show no message. */
export function nextStreak(prevDay: string | undefined, today: string, streak: number): number {
  if (!prevDay || prevDay === today) return Math.max(streak, 1);
  const [year, month, day] = prevDay.split("-").map(Number);
  const next = dayKey(new Date(year, month - 1, day + 1));
  return next === today ? streak + 1 : 1;
}
