export interface ReviewCard {
  box: number;
  due: string;
}

const INTERVAL = [1, 2, 4, 8, 16];

function addDays(today: string, days: number): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Leitner boxes 1–5. A miss returns the card to box 1. */
export function review<T extends ReviewCard>(card: T, correct: boolean, today: string): T {
  const box = correct ? Math.min(5, Math.max(1, card.box) + 1) : 1;
  return { ...card, box, due: addDays(today, INTERVAL[box - 1]) };
}

export function due<T extends ReviewCard>(cards: T[], today: string): T[] {
  return cards.filter((card) => card.due <= today);
}
