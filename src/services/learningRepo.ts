import { localToday } from '../lib/date';
import { createCard, type CardState, type DateString } from '../core';
import { getItems, introduceItems, planNewItems, type Item } from './cardsRepo';
import {
  transformLearningStats,
  type LearningStats,
  type RawLearningStats,
} from '../core/stats';
import { supabase } from './supabase';

export type { LearningStats } from '../core/stats';

export interface LoadMoreResult {
  itemIds: string[];
  items: Record<string, Item>;
  cards: Record<string, CardState>;
}

/**
 * Introduces up to `limit` extra new words right now, deck by deck in the order the
 * user started them. Paused decks are skipped (see migration 0004).
 */
export async function loadMoreNew(
  languageCode: string,
  limit: number,
  today: DateString = localToday(),
): Promise<LoadMoreResult> {
  if (limit <= 0) return { itemIds: [], items: {}, cards: {} };

  const planned = await planNewItems(languageCode, today, limit);
  if (planned.length === 0) return { itemIds: [], items: {}, cards: {} };

  await introduceItems(planned, today);

  const itemIds = planned.map((p) => p.itemId);
  const items = await getItems(itemIds);
  const cardStates: Record<string, CardState> = {};
  for (const itemId of itemIds) cardStates[itemId] = createCard(itemId, today);
  return { itemIds, items, cards: cardStates };
}

export async function getStats(languageCode: string): Promise<LearningStats> {
  const today = localToday();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const { data, error } = await supabase.rpc('learning_stats', {
    p_language: languageCode,
    p_today: today,
    p_tz: timeZone,
  });
  if (error) throw new Error(`getStats: ${error.message}`);
  if (!data || typeof data !== 'object') throw new Error('getStats: invalid statistics response');
  return transformLearningStats(data as unknown as RawLearningStats, today);
}
