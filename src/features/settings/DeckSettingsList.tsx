import { useCallback, useEffect, useState } from 'react';
import {
  listDecks,
  startDeck,
  updateDeckSettings,
  type Deck,
} from '../../services/cardsRepo';
import { tDeckSettings as s } from '../../i18n/en.decks';

/** Lists the decks of a language: start a deck, set its daily new words, pause it. */
export default function DeckSettingsList({ languageCode }: { languageCode: string }) {
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const list = await listDecks(languageCode);
      setDecks(list);
      setDrafts({});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [languageCode]);

  useEffect(() => {
    setDecks(null);
    load();
  }, [load]);

  async function run(deckId: string, action: () => Promise<void>) {
    setBusyId(deckId);
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  }

  function handleSave(deck: Deck) {
    const text = (drafts[deck.id] ?? '').trim();
    const value = Number(text);
    if (text === '' || !Number.isInteger(value) || value < 0 || value > 50) {
      setError(s.invalidNumber);
      return;
    }
    run(deck.id, () => updateDeckSettings(deck.id, { newPerDay: value }));
  }

  if (!decks && !error) return <p>{s.loading}</p>;
  if (!decks) return <p role="alert" style={{ color: '#b00020' }}>{error}</p>;
  if (decks.length === 0) return <p>{s.noDecks}</p>;

  const total = decks
    .filter((d) => d.started && !d.paused)
    .reduce((sum, d) => sum + (d.newPerDay ?? 0), 0);

  return (
    <section style={{ display: 'grid', gap: 12 }}>
      <h3 style={{ margin: 0 }}>{s.title}</h3>
      <p style={{ margin: 0 }}>{s.intro}</p>
      {error && <p role="alert" style={{ color: '#b00020', margin: 0 }}>{error}</p>}

      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
        {decks.map((deck) => {
          const draft = drafts[deck.id];
          const changed = draft !== undefined && draft !== String(deck.newPerDay);
          return (
            <li key={deck.id} style={{ border: '1px solid #ddd', borderRadius: 12, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>
                  <strong>{deck.name}</strong>
                  {deck.standard && <span style={{ color: '#888' }}> · {deck.standard}</span>}
                </span>
                {!deck.started && (
                  <button type="button" disabled={busyId === deck.id} onClick={() => run(deck.id, () => startDeck(deck.id))}>
                    {s.start}
                  </button>
                )}
              </div>

              {deck.started && (
                <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {s.newPerDay}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={50}
                      value={draft ?? String(deck.newPerDay ?? 0)}
                      onChange={(e) => setDrafts({ ...drafts, [deck.id]: e.target.value })}
                      style={{ width: 70, padding: 8, fontSize: 16 }}
                    />
                    <button type="button" disabled={!changed || busyId === deck.id} onClick={() => handleSave(deck)}>
                      {busyId === deck.id ? s.saving : s.save}
                    </button>
                  </label>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={busyId === deck.id}
                      onClick={() => run(deck.id, () => updateDeckSettings(deck.id, { paused: !deck.paused }))}
                    >
                      {deck.paused ? s.resume : s.pause}
                    </button>
                    {deck.paused && <small style={{ color: '#888' }}>{s.paused}</small>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p style={{ margin: 0, fontWeight: 600 }}>{s.total(total)}</p>
    </section>
  );
}
