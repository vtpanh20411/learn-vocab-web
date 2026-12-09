import type { CardState, DateString, Rating } from './types';

/**
 * Leitner boxes. Box i means "review again after INTERVALS_DAYS[i] days".
 * 1, 3, 7, 14, 30, 60, 90, 120 days.
 */
export const INTERVALS_DAYS = [1, 3, 7, 14, 30, 60, 90, 120] as const;

export const MAX_BOX = INTERVALS_DAYS.length - 1;

/** Box value of a card that has never been reviewed. */
export const NEW_BOX = -1;

const DAY_MS = 86_400_000;

function parseDate(date: DateString): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Invalid date (expected YYYY-MM-DD): ${date}`);
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  // Reject impossible dates such as 2026-02-31.
  if (new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid date: ${date}`);
  }
  return time;
}

/** Adds whole days to a YYYY-MM-DD date. Uses UTC math, so DST never shifts the result. */
export function addDays(date: DateString, days: number): DateString {
  return new Date(parseDate(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Number of days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: DateString, to: DateString): number {
  return Math.round((parseDate(to) - parseDate(from)) / DAY_MS);
}

/** Review interval in days for a box. A new card (box < 0) uses the first interval. */
export function intervalFor(box: number): number {
  return INTERVALS_DAYS[Math.min(Math.max(box, 0), MAX_BOX)];
}

/** Creates the state of an item the user has just been introduced to. */
export function createCard(itemId: string, today: DateString): CardState {
  parseDate(today);
  return { itemId, box: NEW_BOX, reps: 0, lapses: 0, dueDate: today, lastReviewed: null };
}

/**
 * Box transition for a rating.
 * - forget: go back one box (never below the first box)
 * - hard:   stay in the same box
 * - easy:   go forward one box (never above the last box)
 *
 * A new card counts as being in the first box, so a new card gives:
 * forget -> box 0, hard -> box 0, easy -> box 1.
 */
export function nextBox(box: number, rating: Rating): number {
  const current = Math.min(Math.max(box, 0), MAX_BOX);
  switch (rating) {
    case 'forget':
      return Math.max(current - 1, 0);
    case 'hard':
      return current;
    case 'easy':
      return Math.min(current + 1, MAX_BOX);
  }
}

/** Returns the new state of a card after a review. The input is not modified. */
export function review(card: CardState, rating: Rating, today: DateString): CardState {
  const box = nextBox(card.box, rating);
  return {
    ...card,
    box,
    reps: card.reps + 1,
    lapses: card.lapses + (rating === 'forget' ? 1 : 0),
    lastReviewed: today,
    dueDate: addDays(today, intervalFor(box)),
  };
}

/** True if the card has never been reviewed. */
export function isNewCard(card: CardState): boolean {
  return card.reps === 0;
}

/** True if the card should be reviewed on `today` (due today or overdue). */
export function isDue(card: CardState, today: DateString): boolean {
  parseDate(today);
  return card.dueDate <= today;
}

/** Days past the due date (0 if due today or not yet due). */
export function daysOverdue(card: CardState, today: DateString): number {
  return Math.max(0, daysBetween(card.dueDate, today));
}
