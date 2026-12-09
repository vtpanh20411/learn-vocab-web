import { describe, expect, it } from 'vitest';
import {
  INTERVALS_DAYS,
  MAX_BOX,
  NEW_BOX,
  addDays,
  createCard,
  daysBetween,
  daysOverdue,
  intervalFor,
  isDue,
  isNewCard,
  nextBox,
  review,
} from './srs';

const TODAY = '2026-12-09';

describe('intervals', () => {
  it('follows 1, 3, 7, 14, 30, 60, 90, 120 days', () => {
    expect([...INTERVALS_DAYS]).toEqual([1, 3, 7, 14, 30, 60, 90, 120]);
    expect(MAX_BOX).toBe(7);
  });

  it('intervalFor clamps out-of-range boxes', () => {
    expect(intervalFor(NEW_BOX)).toBe(1);
    expect(intervalFor(0)).toBe(1);
    expect(intervalFor(7)).toBe(120);
    expect(intervalFor(99)).toBe(120);
  });
});

describe('dates', () => {
  it('adds days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-09', 1)).toBe('2026-12-10');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-12-09', 120)).toBe('2027-04-08');
  });

  it('computes day differences', () => {
    expect(daysBetween('2026-12-09', '2026-12-12')).toBe(3);
    expect(daysBetween('2026-12-12', '2026-12-09')).toBe(-3);
  });

  it('rejects invalid dates', () => {
    expect(() => addDays('2026-02-31', 1)).toThrow();
    expect(() => addDays('09/12/2026', 1)).toThrow();
  });
});

describe('nextBox', () => {
  it('forget goes back one box but never below the first', () => {
    expect(nextBox(4, 'forget')).toBe(3);
    expect(nextBox(1, 'forget')).toBe(0);
    expect(nextBox(0, 'forget')).toBe(0);
  });

  it('hard keeps the same box', () => {
    expect(nextBox(0, 'hard')).toBe(0);
    expect(nextBox(5, 'hard')).toBe(5);
    expect(nextBox(MAX_BOX, 'hard')).toBe(MAX_BOX);
  });

  it('easy goes forward one box but never above the last', () => {
    expect(nextBox(0, 'easy')).toBe(1);
    expect(nextBox(6, 'easy')).toBe(7);
    expect(nextBox(MAX_BOX, 'easy')).toBe(MAX_BOX);
  });

  it('treats a new card as being in the first box', () => {
    expect(nextBox(NEW_BOX, 'forget')).toBe(0);
    expect(nextBox(NEW_BOX, 'hard')).toBe(0);
    expect(nextBox(NEW_BOX, 'easy')).toBe(1);
  });
});

describe('review', () => {
  it('schedules a first review 1 day later after hard on a new card', () => {
    const next = review(createCard('w1', TODAY), 'hard', TODAY);
    expect(next).toMatchObject({
      box: 0,
      reps: 1,
      lapses: 0,
      lastReviewed: TODAY,
      dueDate: '2026-12-10',
    });
  });

  it('walks the full Leitner ladder with easy answers', () => {
    let card = createCard('w1', TODAY);
    let day = TODAY;
    const gaps: number[] = [];
    for (let i = 0; i < 9; i++) {
      card = review(card, 'easy', day);
      gaps.push(daysBetween(day, card.dueDate));
      day = card.dueDate;
    }
    // New + easy lands in box 1 (3 days); the ladder tops out at 120 days.
    expect(gaps).toEqual([3, 7, 14, 30, 60, 90, 120, 120, 120]);
    expect(card.box).toBe(MAX_BOX);
  });

  it('forget counts a lapse and moves one box back', () => {
    const card = { ...createCard('w1', TODAY), box: 3, reps: 4 };
    const next = review(card, 'forget', TODAY);
    expect(next.box).toBe(2);
    expect(next.lapses).toBe(1);
    expect(next.reps).toBe(5);
    expect(next.dueDate).toBe(addDays(TODAY, 7));
  });

  it('does not modify the input card', () => {
    const card = createCard('w1', TODAY);
    const snapshot = { ...card };
    review(card, 'easy', TODAY);
    expect(card).toEqual(snapshot);
  });
});

describe('due state', () => {
  it('detects new, due and overdue cards', () => {
    const fresh = createCard('w1', TODAY);
    expect(isNewCard(fresh)).toBe(true);

    const reviewed = review(fresh, 'hard', TODAY);
    expect(isNewCard(reviewed)).toBe(false);
    expect(isDue(reviewed, TODAY)).toBe(false);
    expect(isDue(reviewed, '2026-12-10')).toBe(true);
    expect(isDue(reviewed, '2026-12-20')).toBe(true);
    expect(daysOverdue(reviewed, '2026-12-13')).toBe(3);
    expect(daysOverdue(reviewed, TODAY)).toBe(0);
  });
});
