/**
 * cardsRepo: the ONLY place in the app that talks to the database about
 * languages, decks, words and the user's learning progress.
 *
 * It turns database rows into the plain types used by `src/core`, and turns
 * the results of `src/core` back into database writes. Every call runs as the
 * signed-in user, so Row Level Security decides what each person can see.
 */
import { supabase } from './supabase';
import {
  DEFAULT_CONFIG,
  buildQueue,
  createCard,
  review,
  type CardState,
  type DateString,
  type Direction,
  type QueueItem,
  type Rating,
  type SessionConfig,
} from '../core';
import { localToday, startOfLocalDayIso } from '../lib/date';

/* ------------------------------------------------------------------ */
/* Types used by the UI                                                */
/* ------------------------------------------------------------------ */

export interface Language {
  code: string;
  name: string;
  nativeName: string | null;
  ttsLang: string;
  /** Link template, `{term}` is replaced by the word. */
  dictionaryUrl: string | null;
  hasStrokeOrder: boolean;
}

export interface Deck {
  id: string;
  languageCode: string;
  slug: string;
  name: string;
  standard: string | null;
  levelCode: string | null;
  levelRank: number;
  /** True when the current user has started this deck. */
  started: boolean;
}

export interface Item {
  id: string;
  languageCode: string;
  term: string;
  pronunciation: string | null;
  meaning: string;
  meaningLang: string;
  example: string | null;
  audioUrl: string | null;
  meta: Record<string, unknown>;
}

export interface UserSettings {
  newPerDay: number;
  forwardRatio: number;
  activeLanguage: string;
}

/** Everything the study screen needs for one day. */
export interface TodaySession {
  queue: QueueItem[];
  /** Word details by item id. */
  items: Record<string, Item>;
  /** Learning state by item id (needed to schedule the next review). */
  cards: Record<string, CardState>;
  config: SessionConfig;
}

export interface ProgressRow {
  item: Pick<Item, 'id' | 'term' | 'pronunciation'>;
  card: CardState;
}

export interface DeckWordProgress {
  item: Item;
  card: CardState | null;
}

/* ------------------------------------------------------------------ */
/* Row shapes returned by Supabase                                     */
/* ------------------------------------------------------------------ */

interface CardRow {
  item_id: string;
  box: number;
  reps: number;
  lapses: number;
  due_date: string;
  last_reviewed: string | null;
}

interface ItemRow {
  id: string;
  language_code: string;
  term: string;
  pronunciation: string | null;
  meaning: string;
  meaning_lang: string;
  example: string | null;
  audio_url: string | null;
  meta: Record<string, unknown> | null;
}

const CARD_COLUMNS = 'item_id, box, reps, lapses, due_date, last_reviewed';
const ITEM_COLUMNS =
  'id, language_code, term, pronunciation, meaning, meaning_lang, example, audio_url, meta';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function fail(context: string, error: { message: string }): never {
  throw new Error(`${context}: ${error.message}`);
}

function chunk<T>(list: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  return parts;
}

function toCard(row: CardRow): CardState {
  return {
    itemId: row.item_id,
    box: row.box,
    reps: row.reps,
    lapses: row.lapses,
    dueDate: row.due_date,
    lastReviewed: row.last_reviewed,
  };
}

function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    languageCode: row.language_code,
    term: row.term,
    pronunciation: row.pronunciation,
    meaning: row.meaning,
    meaningLang: row.meaning_lang,
    example: row.example,
    audioUrl: row.audio_url,
    meta: row.meta ?? {},
  };
}

/* ------------------------------------------------------------------ */
/* Languages, settings, decks                                          */
/* ------------------------------------------------------------------ */

export async function listLanguages(): Promise<Language[]> {
  const { data, error } = await supabase
    .from('languages')
    .select('code, name, native_name, tts_lang, dictionary_url, has_stroke_order')
    .order('sort_order');
  if (error) fail('listLanguages', error);
  return (data as any[]).map((r) => ({
    code: r.code,
    name: r.name,
    nativeName: r.native_name,
    ttsLang: r.tts_lang,
    dictionaryUrl: r.dictionary_url,
    hasStrokeOrder: r.has_stroke_order,
  }));
}

/** Reads the user's settings, creating the default row on first use. */
export async function getSettings(): Promise<UserSettings> {
  const read = () =>
    supabase.from('user_settings').select('new_per_day, forward_ratio, active_language').maybeSingle();

  let { data, error } = await read();
  if (error) fail('getSettings', error);
  if (!data) {
    const created = await supabase
      .from('user_settings')
      .upsert({ active_language: 'zh' }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (created.error) fail('getSettings (create)', created.error);
    ({ data, error } = await read());
    if (error) fail('getSettings', error);
  }
  const row = data as any;
  return {
    newPerDay: row.new_per_day,
    forwardRatio: Number(row.forward_ratio),
    activeLanguage: row.active_language,
  };
}

export async function setActiveLanguage(code: string): Promise<void> {
  const { error } = await supabase
    .from('user_settings')
    .upsert({ active_language: code }, { onConflict: 'user_id' });
  if (error) fail('setActiveLanguage', error);
}

export async function listDecks(languageCode: string): Promise<Deck[]> {
  const [decks, started] = await Promise.all([
    supabase
      .from('decks')
      .select('id, language_code, slug, name, standard, level_code, level_rank')
      .eq('language_code', languageCode)
      .order('sort_order')
      .order('level_rank'),
    supabase.from('user_decks').select('deck_id'),
  ]);
  if (decks.error) fail('listDecks', decks.error);
  if (started.error) fail('listDecks (started)', started.error);

  const startedIds = new Set((started.data as any[]).map((r) => r.deck_id as string));
  return (decks.data as any[]).map((r) => ({
    id: r.id,
    languageCode: r.language_code,
    slug: r.slug,
    name: r.name,
    standard: r.standard,
    levelCode: r.level_code,
    levelRank: r.level_rank,
    started: startedIds.has(r.id),
  }));
}

/** Marks a deck as started so its words enter the daily queue. */
export async function startDeck(deckId: string): Promise<void> {
  const { error } = await supabase
    .from('user_decks')
    .upsert({ deck_id: deckId }, { onConflict: 'user_id,deck_id', ignoreDuplicates: true });
  if (error) fail('startDeck', error);
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

export async function getItems(ids: string[]): Promise<Record<string, Item>> {
  const result: Record<string, Item> = {};
  // Chunked so the request URL stays short when a queue is long.
  for (const part of chunk([...new Set(ids)], 100)) {
    const { data, error } = await supabase.from('items').select(ITEM_COLUMNS).in('id', part);
    if (error) fail('getItems', error);
    for (const row of data as ItemRow[]) result[row.id] = toItem(row);
  }
  return result;
}

/** Returns every word in a deck together with this user's optional review state. */
export async function loadDeckProgress(
  languageCode: string,
  deckName: string,
): Promise<DeckWordProgress[]> {
  const { data: matchingDecks, error: deckError } = await supabase
    .from('decks')
    .select('id')
    .eq('language_code', languageCode)
    .eq('name', deckName)
    .limit(2);
  if (deckError) fail('loadDeckProgress (deck)', deckError);
  if (!matchingDecks || matchingDecks.length === 0) {
    throw new Error(`loadDeckProgress: deck not found: ${deckName}`);
  }
  if (matchingDecks.length > 1) {
    throw new Error(`loadDeckProgress: deck name is ambiguous: ${deckName}`);
  }
  const deckId = matchingDecks[0].id as string;

  const { data: deckItems, error: itemsError } = await supabase
    .from('deck_items')
    .select('item_id, position')
    .eq('deck_id', deckId)
    .order('position');
  if (itemsError) fail('loadDeckProgress (items)', itemsError);

  const itemIds = (deckItems as Array<{ item_id: string }>).map((row) => row.item_id);
  const items = await getItems(itemIds);
  const cardsById: Record<string, CardState> = {};

  for (const part of chunk(itemIds, 100)) {
    const { data, error } = await supabase
      .from('cards')
      .select(CARD_COLUMNS)
      .in('item_id', part);
    if (error) fail('loadDeckProgress (cards)', error);
    for (const row of data as CardRow[]) {
      const card = toCard(row);
      cardsById[card.itemId] = card;
    }
  }

  return itemIds.flatMap((itemId) => {
    const item = items[itemId];
    if (!item) return [];
    return [{ item, card: cardsById[itemId] ?? null }];
  });
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** Cards that are due today (or overdue) plus cards never answered yet. */
async function fetchOpenCards(languageCode: string, today: DateString): Promise<CardState[]> {
  const { data, error } = await supabase
    .from('cards')
    .select(`${CARD_COLUMNS}, items!inner(language_code)`)
    .eq('items.language_code', languageCode)
    .or(`reps.eq.0,due_date.lte.${today}`);
  if (error) fail('fetchOpenCards', error);
  return (data as CardRow[]).map(toCard);
}

/** How many new words the user was introduced to today (local day). */
async function countIntroducedToday(languageCode: string, today: DateString): Promise<number> {
  const { count, error } = await supabase
    .from('cards')
    .select('item_id, items!inner(language_code)', { count: 'exact', head: true })
    .eq('items.language_code', languageCode)
    .gte('introduced_at', startOfLocalDayIso(today));
  if (error) fail('countIntroducedToday', error);
  return count ?? 0;
}

/** Next words to teach, from the decks the user started (see migration 0002). */
async function fetchUnseenItemIds(languageCode: string, limit: number): Promise<string[]> {
  if (limit <= 0) return [];
  const { data, error } = await supabase.rpc('unseen_items', {
    p_language: languageCode,
    p_limit: limit,
  });
  if (error) fail('fetchUnseenItemIds', error);
  return (data as { item_id: string }[]).map((r) => r.item_id);
}

/** Creates card rows for words the user is seeing for the first time. */
async function introduceItems(itemIds: string[], today: DateString): Promise<void> {
  if (itemIds.length === 0) return;
  const rows = itemIds.map((id) => {
    const card = createCard(id, today);
    return {
      item_id: card.itemId,
      box: card.box,
      reps: card.reps,
      lapses: card.lapses,
      due_date: card.dueDate,
    };
  });
  const { error } = await supabase
    .from('cards')
    .upsert(rows, { onConflict: 'user_id,item_id', ignoreDuplicates: true });
  if (error) fail('introduceItems', error);
}

/**
 * Builds today's study session for one language:
 * reads progress, decides which new words to teach, saves those new cards,
 * and returns the queue together with the word details.
 */
export async function loadTodaySession(
  languageCode: string,
  today: DateString = localToday(),
  rng?: () => number,
): Promise<TodaySession> {
  const settings = await getSettings();
  const config: SessionConfig = {
    ...DEFAULT_CONFIG,
    newPerDay: settings.newPerDay,
    forwardRatio: settings.forwardRatio,
  };

  const [openCards, introducedToday] = await Promise.all([
    fetchOpenCards(languageCode, today),
    countIntroducedToday(languageCode, today),
  ]);

  const quota = Math.max(0, config.newPerDay - introducedToday);
  const unseenItemIds = await fetchUnseenItemIds(languageCode, quota);

  const { queue, introduce } = buildQueue({
    cards: openCards,
    unseenItemIds,
    newIntroducedToday: introducedToday,
    today,
    config,
    rng,
  });

  await introduceItems(introduce, today);

  const cards: Record<string, CardState> = {};
  for (const card of openCards) cards[card.itemId] = card;
  for (const id of introduce) cards[id] = createCard(id, today);

  const items = await getItems(queue.map((q) => q.itemId));
  return { queue, items, cards, config };
}

/**
 * Saves one answer: applies the Leitner rules, updates the card, and appends a
 * history row. Returns the new card state.
 */
export async function recordAnswer(
  card: CardState,
  rating: Rating,
  direction: Direction,
  today: DateString = localToday(),
): Promise<CardState> {
  const next = review(card, rating, today);

  const { data, error } = await supabase
    .from('cards')
    .update({
      box: next.box,
      reps: next.reps,
      lapses: next.lapses,
      due_date: next.dueDate,
      last_reviewed: next.lastReviewed,
      updated_at: new Date().toISOString(),
    })
    .eq('item_id', next.itemId)
    .select('item_id');
  if (error) fail('recordAnswer', error);
  if (!data || data.length !== 1) {
    throw new Error('recordAnswer: card not found. Was it introduced for this user?');
  }

  // The history row is for statistics only: a failure here must not lose the answer.
  const log = await supabase.from('review_logs').insert({
    item_id: card.itemId,
    rating,
    direction,
    box_before: card.box,
    box_after: next.box,
  });
  if (log.error) console.warn('review_logs insert failed:', log.error.message);

  return next;
}

/** Every card the user has started in a language, for the progress screen. */
export async function listProgress(languageCode: string): Promise<ProgressRow[]> {
  const { data, error } = await supabase
    .from('cards')
    .select(`${CARD_COLUMNS}, items!inner(id, term, pronunciation, language_code)`)
    .eq('items.language_code', languageCode)
    .order('introduced_at');
  if (error) fail('listProgress', error);
  return (data as any[]).map((r) => ({
    item: { id: r.items.id, term: r.items.term, pronunciation: r.items.pronunciation },
    card: toCard(r as CardRow),
  }));
}
