import { useCallback, useEffect, useState } from 'react';
import { answer, currentItem, extendWithNew, isFinished, remaining, startSession } from '../../core';
import type { Rating, Session } from '../../core';
import {
  loadTodaySession,
  recordAnswer,
  type Item,
  type TodaySession,
} from '../../services/cardsRepo';
import { loadMoreNew } from '../../services/learningRepo';
import { t } from '../../i18n/en';

export interface CurrentCard {
  item: Item;
  card: TodaySession['cards'][string];
  isNew: boolean;
  direction: NonNullable<ReturnType<typeof currentItem>>['direction'];
}

type SessionStatus = 'loading' | 'ready' | 'error';

interface SessionState {
  status: SessionStatus;
  session: Session | null;
  data: TodaySession | null;
  error: string | null;
  busy: boolean;
  saveError: boolean;
  answers: number;
}

export function useSession(languageCode: string) {
  const [noMoreNew, setNoMoreNew] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [state, setState] = useState<SessionState>({
    status: 'loading',
    session: null,
    data: null,
    error: null,
    busy: false,
    saveError: false,
    answers: 0,
  });

  const reload = useCallback(() => {
    let cancelled = false;
    setNoMoreNew(false);
    setLoadingMore(false);
    setState((previous) => ({
      ...previous,
      status: 'loading',
      error: null,
      saveError: false,
    }));

    void loadTodaySession(languageCode).then(
      (data) => {
        if (cancelled) return;
        setState({
          status: 'ready',
          session: startSession(data.queue),
          data,
          error: null,
          busy: false,
          saveError: false,
          answers: 0,
        });
      },
      (cause: unknown) => {
        if (cancelled) return;
        setState((previous) => ({
          ...previous,
          status: 'error',
          error: cause instanceof Error ? cause.message : t.loadFailed,
        }));
      },
    );

    return () => {
      cancelled = true;
    };
  }, [languageCode]);

  useEffect(reload, [reload]);

  const loadMore = useCallback(async () => {
    if (loadingMore || state.status !== 'ready' || !state.session || !state.data) return;
    setLoadingMore(true);
    setNoMoreNew(false);
    try {
      const more = await loadMoreNew(languageCode, state.data.config.newPerDay);
      if (more.itemIds.length === 0) {
        setNoMoreNew(true);
        return;
      }
      setState((previous) => {
        if (!previous.session || !previous.data) return previous;
        return {
          ...previous,
          session: extendWithNew(
            previous.session,
            more.itemIds,
            Math.random,
            previous.data.config.forwardRatio,
          ),
          data: {
            ...previous.data,
            items: { ...previous.data.items, ...more.items },
            cards: { ...previous.data.cards, ...more.cards },
          },
        };
      });
    } catch (cause: unknown) {
      setState((previous) => ({
        ...previous,
        error: cause instanceof Error ? cause.message : t.loadFailed,
        status: 'error',
      }));
    } finally {
      setLoadingMore(false);
    }
  }, [languageCode, loadingMore, state.status, state.session, state.data]);

  const rate = useCallback(async (rating: Rating) => {
    if (state.busy || state.status !== 'ready' || !state.session || !state.data) return;
    const queueItem = currentItem(state.session);
    if (!queueItem) return;

    const itemCard = state.data.cards[queueItem.itemId];
    if (!itemCard) {
      setState((previous) => ({ ...previous, saveError: true }));
      return;
    }

    setState((previous) => ({ ...previous, busy: true, saveError: false }));

    try {
      const nextCard = await recordAnswer(
        itemCard,
        rating,
        queueItem.direction,
      );
      setState((previous) => {
        if (!previous.session || !previous.data) return previous;
        return {
          ...previous,
          busy: false,
          session: answer(previous.session, rating, previous.data.config),
          data: {
            ...previous.data,
            cards: { ...previous.data.cards, [nextCard.itemId]: nextCard },
          },
          answers: previous.answers + 1,
        };
      });
    } catch (cause: unknown) {
      console.error('Failed to save answer:', cause);
      setState((previous) => ({
        ...previous,
        busy: false,
        saveError: true,
      }));
    }
  }, [state.busy, state.status, state.session, state.data]);

  const session = state.session;
  const queueItem = session ? currentItem(session) : undefined;
  const current: CurrentCard | undefined = queueItem && state.data
    ? {
        item: state.data.items[queueItem.itemId],
        card: state.data.cards[queueItem.itemId],
        isNew: queueItem.isNew,
        direction: queueItem.direction,
      }
    : undefined;

  const counts = session ? remaining(session) : { newCards: 0, reviews: 0 };

  return {
    status: state.status,
    error: state.error,
    reload,
    busy: state.busy,
    saveError: state.saveError,
    answers: state.answers,
    finished: session ? isFinished(session) : false,
    total: session?.total ?? 0,
    completed: session?.completed ?? 0,
    counts,
    current,
    rate,
    newPerDay: state.data?.config.newPerDay ?? 0,
    noMoreNew,
    loadingMore,
    loadMore,
  };
}