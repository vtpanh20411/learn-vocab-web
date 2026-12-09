/** Calendar day in the user's local time, formatted YYYY-MM-DD. */
export type DateString = string;

/** The three answers a user can give for a card. */
export type Rating = 'forget' | 'hard' | 'easy';

/** Which side of the card is shown first. */
export type Direction = 'meaning_to_term' | 'term_to_meaning';

/** Per-user learning state of one item (one row of the `cards` table). */
export interface CardState {
  itemId: string;
  /**
   * Leitner box index into INTERVALS_DAYS.
   * -1 (NEW_BOX) means the card has never been reviewed.
   */
  box: number;
  /** Total number of reviews, including the first one. */
  reps: number;
  /** Number of times the user answered "forget". */
  lapses: number;
  dueDate: DateString;
  lastReviewed: DateString | null;
}

/** One card waiting in today's study queue. */
export interface QueueItem {
  itemId: string;
  direction: Direction;
  isNew: boolean;
}

export interface SessionConfig {
  /** Max number of brand-new items introduced per day. */
  newPerDay: number;
  /** Share of cards asked meaning -> term (0..1). The rest are term -> meaning. */
  forwardRatio: number;
  /** When true, a "forget" card comes back at the end of the same session. */
  requeueForgotten: boolean;
}

/** Immutable state of a running study session. */
export interface Session {
  queue: QueueItem[];
  /** Number of cards the session started with (plus any added later). */
  total: number;
  /** Number of cards finished (answered hard/easy, or forget without requeue). */
  completed: number;
}
