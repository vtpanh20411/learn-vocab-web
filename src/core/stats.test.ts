import { describe, expect, it } from 'vitest';
import { getDeckWordStage, transformLearningStats, type RawLearningStats } from './stats';

describe('transformLearningStats', () => {
  it('builds stage totals, 14-day data, streak, and deck progress', () => {
    const raw: RawLearningStats = {
      startedWords: 8,
      unanswered: 2,
      dueToday: 3,
      boxes: { '0': 2, '2': 2, '4': 1, '5': 1 },
      reviewDays: [
        { day: '2026-12-28', count: 2 },
        { day: '2026-12-29', count: 3 },
        { day: '2026-12-30', count: 1 },
      ],
      decks: [{ name: 'HSK 1', total: 10, started: 8, mastered: 1 }],
    };

    const result = transformLearningStats(raw, '2026-12-30');

    expect(result.stages).toEqual({ learning: 2, reviewing: 3, mastered: 1 });
    expect(result.last14).toHaveLength(14);
    expect(result.last14.at(-1)).toEqual({ day: '2026-12-30', count: 1 });
    expect(result.streak).toBe(3);
  });

  it('allows a streak that is current through yesterday', () => {
    const result = transformLearningStats({
      startedWords: 1,
      unanswered: 0,
      dueToday: 0,
      boxes: {},
      reviewDays: [{ day: '2026-12-29', count: 1 }],
      decks: [],
    }, '2026-12-30');

    expect(result.streak).toBe(1);
  });

  it('classifies unlearned and spaced-review words by card progress', () => {
    expect(getDeckWordStage(null)).toBe('toLearn');
    expect(getDeckWordStage({ box: 0, reps: 0 })).toBe('toLearn');
    expect(getDeckWordStage({ box: 1, reps: 1 })).toBe('learning');
    expect(getDeckWordStage({ box: 2, reps: 1 })).toBe('reviewing');
    expect(getDeckWordStage({ box: 5, reps: 1 })).toBe('mastered');
  });
});
