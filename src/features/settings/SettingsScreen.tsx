import { useEffect, useState } from 'react';
import { t } from '../../i18n/en';
import {
  getSettings,
  listDecks,
  startDeck,
  type Deck,
} from '../../services/cardsRepo';

export default function SettingsScreen() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const settings = await getSettings();
        const nextDecks = await listDecks(settings.activeLanguage);
        if (!cancelled) setDecks(nextDecks);
      } catch (cause: unknown) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t.loadFailed);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleStart(deckId: string) {
    setStarting(deckId);
    setError(null);
    try {
      await startDeck(deckId);
      setDecks((current) =>
        current.map((deck) => deck.id === deckId ? { ...deck, started: true } : deck),
      );
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : t.loadFailed);
    } finally {
      setStarting(null);
    }
  }

  return (
    <section>
      <h2 style={{ marginTop: 0 }}>{t.settings}</h2>
      <h3>{t.decks}</h3>
      {loading && <p>{t.loadingDecks}</p>}
      {error && <p role="alert" style={{ color: '#b00020' }}>{error}</p>}
      {!loading && decks.length === 0 && <p>{t.noDecks}</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {decks.map((deck) => (
          <div
            key={deck.id}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #ddd', borderRadius: 10, padding: 10 }}
          >
            <strong>{deck.name}</strong>
            {deck.started ? (
              <span style={{ color: '#666', fontSize: 13 }}>{t.deckStarted}</span>
            ) : (
              <button
                type="button"
                disabled={starting === deck.id}
                onClick={() => void handleStart(deck.id)}
              >
                {starting === deck.id ? t.loading : t.startDeck}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
