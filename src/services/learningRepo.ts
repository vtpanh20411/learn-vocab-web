import { localToday } from '../lib/date';
import { createCard, type CardState, type DateString } from '../core';
import { getItems, type Item } from './cardsRepo';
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

export async function loadMoreNew(
  languageCode: string,
  limit: number,
  today: DateString = localToday(),
): Promise<LoadMoreResult> {
  if (limit <= 0) return { itemIds: [], items: {}, cards: {} };

  const { data: unseen, error: unseenError } = await supabase.rpc('unseen_items', {
    p_language: languageCode,
    p_limit: limit,
  });
  if (unseenError) throw new Error(`loadMoreNew: ${unseenError.message}`);

  const itemIds = ((unseen ?? []) as Array<{ item_id: string }>).map((row) => row.item_id);
  if (itemIds.length === 0) return { itemIds: [], items: {}, cards: {} };

  const cards = itemIds.map((itemId) => {
    const card = createCard(itemId, today);
    return {
      item_id: card.itemId,
      box: card.box,
      reps: card.reps,
      lapses: card.lapses,
      due_date: card.dueDate,
    };
  });
  const { error: insertError } = await supabase
    .from('cards')
    .upsert(cards, { onConflict: 'user_id,item_id', ignoreDuplicates: true });
  if (insertError) throw new Error(`loadMoreNew: ${insertError.message}`);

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
