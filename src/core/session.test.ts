import { describe, expect, it } from 'vitest';
import {
  answer,
  buildQueue,
  currentItem,
  extendWithNew,
  isFinished,
  pickDirection,
  remaining,
  startSession,
} from './session';
import { createCard, review } from './srs';
import type { CardState } from './types';

const TODAY = '2026-12-09';
const always = (value: number) => () => value;

/** A card that has been reviewed once and is due on `dueDate`. */
function reviewedCard(itemId: string, dueDate: string): CardState {
  return { ...createCard(itemId, TODAY), box: 0, reps: 1, lastReviewed: '2026-12-01', dueDate };
}

describe('pickDirection', () => {
  it('uses forwardRatio as the threshold', () => {
    expect(pickDirection(always(0.69), 0.7)).toBe('meaning_to_term');
    expect(pickDirection(always(0.7), 0.7)).toBe('term_to_meaning');
    expect(pickDirection(always(0.99), 0.7)).toBe('term_to_meaning');
  });
});

describe('buildQueue', () => {
  it('puts due reviews first (most overdue first), then new items', () => {
    const cards = [
      reviewedCard('b', '2026-12-08'),
      reviewedCard('a', '2026-12-05'),
      reviewedCard('later', '2026-12-20'),
    ];
    const { queue, introduce } = buildQueue({
      cards,
      unseenItemIds: ['n1', 'n2'],
      newIntroducedToday: 0,
      today: TODAY,
      rng: always(0),
    });
    expect(queue.map((q) => q.itemId)).toEqual(['a', 'b', 'n1', 'n2']);
    expect(queue.map((q) => q.isNew)).toEqual([false, false, true, true]);
    expect(introduce).toEqual(['n1', 'n2']);
  });

  it('limits new items to newPerDay (default 5)', () => {
    const unseen = ['1', '2', '3', '4', '5', '6', '7'];
    const { introduce } = buildQueue({
      cards: [],
      unseenItemIds: unseen,
      newIntroducedToday: 0,
      today: TODAY,
    });
    expect(introduce).toEqual(['1', '2', '3', '4', '5']);
  });

  it('subtracts items already introduced today from the quota', () => {
    const { introduce } = buildQueue({
      cards: [],
      unseenItemIds: ['1', '2', '3', '4', '5'],
      newIntroducedToday: 3,
      today: TODAY,
    });
    expect(introduce).toEqual(['1', '2']);
  });

  it('newQuota overrides the daily limit', () => {
    const unseen = ['1', '2', '3', '4', '5', '6', '7'];
    const more = buildQueue({
      cards: [],
      unseenItemIds: unseen,
      newIntroducedToday: 5,
      newQuota: 7,
      today: TODAY,
    });
    expect(more.introduce).toEqual(unseen);

    const none = buildQueue({
      cards: [],
      unseenItemIds: unseen,
      newIntroducedToday: 0,
      newQuota: 0,
      today: TODAY,
    });
    expect(none.introduce).toEqual([]);
  });

  it('adds nothing new when the quota is used up', () => {
    const { queue, introduce } = buildQueue({
      cards: [],
      unseenItemIds: ['1'],
      newIntroducedToday: 5,
      today: TODAY,
    });
    expect(queue).toEqual([]);
    expect(introduce).toEqual([]);
  });

  it('keeps introduced-but-unanswered cards in the queue', () => {
    const { queue } = buildQueue({
      cards: [createCard('pending', TODAY)],
      unseenItemIds: [],
      newIntroducedToday: 5,
      today: TODAY,
    });
    expect(queue).toMatchObject([{ itemId: 'pending', isNew: true }]);
  });

  it('does not include cards that are not due yet', () => {
    const { queue } = buildQueue({
      cards: [reviewedCard('x', '2026-12-10')],
      unseenItemIds: [],
      newIntroducedToday: 5,
      today: TODAY,
    });
    expect(queue).toEqual([]);
  });

  it('assigns directions by ratio', () => {
    const forward = buildQueue({
      cards: [],
      unseenItemIds: ['1'],
      newIntroducedToday: 0,
      today: TODAY,
      rng: always(0.1),
    });
    const backward = buildQueue({
      cards: [],
      unseenItemIds: ['1'],
      newIntroducedToday: 0,
      today: TODAY,
      rng: always(0.9),
    });
    expect(forward.queue[0].direction).toBe('meaning_to_term');
    expect(backward.queue[0].direction).toBe('term_to_meaning');
  });
});

describe('session flow', () => {
  const makeSession = () =>
    startSession(
      buildQueue({
        cards: [],
        unseenItemIds: ['1', '2'],
        newIntroducedToday: 0,
        today: TODAY,
        rng: always(0),
      }).queue,
    );

  it('starts with the first queue item', () => {
    const session = makeSession();
    expect(currentItem(session)?.itemId).toBe('1');
    expect(session).toMatchObject({ total: 2, completed: 0 });
    expect(isFinished(session)).toBe(false);
  });

  it('hard and easy complete the card', () => {
    let session = makeSession();
    session = answer(session, 'hard');
    expect(currentItem(session)?.itemId).toBe('2');
    expect(session.completed).toBe(1);
    session = answer(session, 'easy');
    expect(isFinished(session)).toBe(true);
    expect(session.completed).toBe(2);
  });

  it('forget sends the card to the end without completing it', () => {
    let session = makeSession();
    session = answer(session, 'forget');
    expect(session.queue.map((q) => q.itemId)).toEqual(['2', '1']);
    expect(session.completed).toBe(0);
    expect(session.total).toBe(2);
  });

  it('forget completes the card when requeueForgotten is off', () => {
    const session = answer(makeSession(), 'forget', { requeueForgotten: false });
    expect(session.queue.map((q) => q.itemId)).toEqual(['2']);
    expect(session.completed).toBe(1);
  });

  it('answering an empty session changes nothing', () => {
    const empty = startSession([]);
    expect(answer(empty, 'easy')).toBe(empty);
  });

  it('does not mutate the previous session', () => {
    const session = makeSession();
    answer(session, 'easy');
    expect(session.queue).toHaveLength(2);
  });

  it('extendWithNew appends new cards and grows the total', () => {
    let session = makeSession();
    session = answer(session, 'easy');
    session = answer(session, 'easy');
    expect(isFinished(session)).toBe(true);

    session = extendWithNew(session, ['3', '4'], always(0.9));
    expect(session.queue.map((q) => q.itemId)).toEqual(['3', '4']);
    expect(session.queue[0].direction).toBe('term_to_meaning');
    expect(session.total).toBe(4);
    expect(remaining(session)).toEqual({ newCards: 2, reviews: 0 });
  });
});

describe('end to end', () => {
  it('a forgotten new card is reviewed again tomorrow in box 0', () => {
    const card = review(createCard('w1', TODAY), 'forget', TODAY);
    expect(card).toMatchObject({ box: 0, lapses: 1, dueDate: '2026-12-10' });
  });
});
