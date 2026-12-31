import { isDue, isNewCard } from './srs';
import type {
  CardState,
  DateString,
  Direction,
  QueueItem,
  Rating,
  Session,
  SessionConfig,
} from './types';

export const DEFAULT_CONFIG: SessionConfig = {
  newPerDay: 5,
  forwardRatio: 0.7,
  requeueForgotten: true,
};

/** Random number in [0, 1). Inject a fixed one in tests. */
export type Rng = () => number;

/** Picks the card direction: `forwardRatio` of the time meaning -> term. */
export function pickDirection(rng: Rng, forwardRatio: number): Direction {
  return rng() < forwardRatio ? 'meaning_to_term' : 'term_to_meaning';
}

export interface BuildQueueInput {
  /** All cards of the user for the active deck(s). */
  cards: CardState[];
  /** Items the user has never been introduced to, in the order they should be taught. */
  unseenItemIds: string[];
  /** How many new items were already introduced today (counts toward newPerDay). */
  newIntroducedToday: number;
  /**
   * Overrides the daily limit. Use it when the caller already decided how many new
   * items to teach (for example per-deck limits applied by the database).
   */
  newQuota?: number;
  today: DateString;
  config?: Partial<SessionConfig>;
  rng?: Rng;
}

export interface BuildQueueResult {
  queue: QueueItem[];
  /** Item ids the caller must create cards for (with createCard) and save. */
  introduce: string[];
}

/**
 * Builds today's queue:
 * 1. due reviews, most overdue first
 * 2. new cards introduced earlier but never answered
 * 3. freshly introduced items, up to the remaining daily quota
 */
export function buildQueue(input: BuildQueueInput): BuildQueueResult {
  const config = { ...DEFAULT_CONFIG, ...input.config };
  const rng = input.rng ?? Math.random;

  const reviews = input.cards
    .filter((c) => !isNewCard(c) && isDue(c, input.today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.itemId.localeCompare(b.itemId));

  const pendingNew = input.cards.filter(isNewCard);

  const quota =
    input.newQuota !== undefined
      ? Math.max(0, input.newQuota)
      : Math.max(0, config.newPerDay - input.newIntroducedToday);
  const introduce = input.unseenItemIds.slice(0, quota);

  const toItem = (itemId: string, isNew: boolean): QueueItem => ({
    itemId,
    isNew,
    direction: pickDirection(rng, config.forwardRatio),
  });

  const queue = [
    ...reviews.map((c) => toItem(c.itemId, false)),
    ...pendingNew.map((c) => toItem(c.itemId, true)),
    ...introduce.map((id) => toItem(id, true)),
  ];

  return { queue, introduce };
}

export function startSession(queue: QueueItem[]): Session {
  return { queue: [...queue], total: queue.length, completed: 0 };
}

/** The card the user should see now, or undefined when the session is finished. */
export function currentItem(session: Session): QueueItem | undefined {
  return session.queue[0];
}

export function isFinished(session: Session): boolean {
  return session.queue.length === 0;
}

/**
 * Records the answer for the current card and returns the next session state.
 * The caller updates the card itself with `review()` from srs.ts.
 * A forgotten card goes to the end of the queue when `requeueForgotten` is true.
 */
export function answer(
  session: Session,
  rating: Rating,
  config: Partial<SessionConfig> = {},
): Session {
  const [head, ...rest] = session.queue;
  if (!head) return session;

  const { requeueForgotten } = { ...DEFAULT_CONFIG, ...config };
  if (rating === 'forget' && requeueForgotten) {
    return { ...session, queue: [...rest, head] };
  }
  return { ...session, queue: rest, completed: session.completed + 1 };
}

/** Adds more new items to the end of a running session ("learn 5 more"). */
export function extendWithNew(
  session: Session,
  itemIds: string[],
  rng: Rng = Math.random,
  forwardRatio: number = DEFAULT_CONFIG.forwardRatio,
): Session {
  const added: QueueItem[] = itemIds.map((itemId) => ({
    itemId,
    isNew: true,
    direction: pickDirection(rng, forwardRatio),
  }));
  return { ...session, queue: [...session.queue, ...added], total: session.total + added.length };
}

/** Counts for the "new / review left" line in the UI. */
export function remaining(session: Session): { newCards: number; reviews: number } {
  const newCards = session.queue.filter((q) => q.isNew).length;
  return { newCards, reviews: session.queue.length - newCards };
}
