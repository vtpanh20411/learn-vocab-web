import type { DateString } from './types';

export interface LearningStats {
  startedWords: number;
  unanswered: number;
  dueToday: number;
  totalReviews: number;
  streak: number;
  stages: {
    learning: number;
    reviewing: number;
    mastered: number;
  };
  last14: Array<{ day: DateString; count: number }>;
  accuracy30: {
    percent: number | null;
    remembered: number;
    total: number;
  };
  decks: Array<{
    name: string;
    total: number;
    started: number;
    mastered: number;
  }>;
}

export interface RawLearningStats {
  startedWords: number;
  unanswered: number;
  dueToday: number;
  totalReviews: number;
  boxes: Record<string, number>;
  reviewDays: Array<{ day: DateString; count: number }>;
  ratings30: Record<string, number>;
  decks: Array<{ name: string; total: number; started: number; mastered: number }>;
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function addDays(day: DateString, amount: number): DateString {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function calculateStreak(reviewDays: Array<{ day: DateString; count: number }>, today: DateString): number {
  const reviewed = new Set(reviewDays.filter((day) => day.count > 0).map((day) => day.day));
  let cursor = reviewed.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (reviewed.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function transformLearningStats(raw: RawLearningStats, today: DateString): LearningStats {
  let learning = 0;
  let reviewing = 0;
  let mastered = 0;
  for (const [boxText, count] of Object.entries(raw.boxes)) {
    const box = Number(boxText);
    const boxCount = asNumber(count);
    if (box >= 5) mastered += boxCount;
    else if (box >= 2) reviewing += boxCount;
    else if (box >= 0) learning += boxCount;
  }

  const counts = new Map(raw.reviewDays.map((day) => [day.day, asNumber(day.count)]));
  const last14 = Array.from({ length: 14 }, (_, index) => {
    const day = addDays(today, index - 13);
    return { day, count: counts.get(day) ?? 0 };
  });

  const forgot = asNumber(raw.ratings30.forget);
  const hard = asNumber(raw.ratings30.hard);
  const easy = asNumber(raw.ratings30.easy);
  const total = forgot + hard + easy;
  const remembered = hard + easy;

  return {
    startedWords: asNumber(raw.startedWords),
    unanswered: asNumber(raw.unanswered),
    dueToday: asNumber(raw.dueToday),
    totalReviews: asNumber(raw.totalReviews),
    streak: calculateStreak(last14, today),
    stages: { learning, reviewing, mastered },
    last14,
    accuracy30: {
      percent: total === 0 ? null : Math.round((remembered / total) * 100),
      remembered,
      total,
    },
    decks: raw.decks.map((deck) => ({
      name: deck.name,
      total: asNumber(deck.total),
      started: asNumber(deck.started),
      mastered: asNumber(deck.mastered),
    })),
  };
}
