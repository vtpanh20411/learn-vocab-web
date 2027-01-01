import { useEffect, useState, type CSSProperties } from 'react';
import { getDeckWordStage } from '../../core';
import { loadDeckProgress, type DeckWordProgress, type Language } from '../../services/cardsRepo';
import { getStats, type LearningStats } from '../../services/learningRepo';
import { tStats as s } from '../../i18n/en.stats';

export default function StatsScreen({ language }: { language: Language }) {
  const [stats, setStats] = useState<LearningStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedDeck, setExpandedDeck] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStats(null);
    setError(null);
    getStats(language.code)
      .then((result) => !cancelled && setStats(result))
      .catch((cause: unknown) => !cancelled &&
        setError(cause instanceof Error ? cause.message : String(cause)));
    return () => {
      cancelled = true;
    };
  }, [language.code]);

  if (error) return <p role="alert" style={{ color: '#b00020' }}>{error}</p>;
  if (!stats) return <p>{s.loading}</p>;
  if (stats.startedWords === 0 && stats.decks.length === 0) return <p>{s.empty}</p>;

  const { stages, unanswered } = stats;
  const stageTotal = unanswered + stages.learning + stages.reviewing + stages.mastered;
  const maxDay = Math.max(1, ...stats.last14.map((day) => day.count));
  const segments = [
    { label: s.stageNew, value: unanswered, color: '#bdbdbd' },
    { label: s.stageLearning, value: stages.learning, color: '#ef9a9a' },
    { label: s.stageReviewing, value: stages.reviewing, color: '#ffcc80' },
    { label: s.stageMastered, value: stages.mastered, color: '#81c784' },
  ];

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <h2 style={{ margin: 0 }}>{s.title}</h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
        <Tile label={s.wordsStarted} value={String(stats.startedWords)} />
        <Tile label={s.dueToday} value={String(stats.dueToday)} />
        <Tile label={s.streak} value={`${stats.streak} ${s.streakUnit(stats.streak)}`} />
      </div>

      <section>
        <h3 style={heading}>{s.stagesTitle}</h3>
        <div style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden', background: '#eee' }}>
          {segments.map((segment) =>
            segment.value > 0 ? (
              <div
                key={segment.label}
                title={`${segment.label}: ${segment.value}`}
                style={{ width: `${stageTotal === 0 ? 0 : (segment.value / stageTotal) * 100}%`, background: segment.color }}
              />
            ) : null,
          )}
        </div>
        <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: 4 }}>
          {segments.map((segment) => (
            <li key={segment.label} style={{ fontSize: 14 }}>
              <span style={{ display: 'inline-block', width: 10, height: 10, background: segment.color, marginRight: 8 }} />
              {segment.label}: <strong>{segment.value}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 style={heading}>{s.last14}</h3>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 90 }}>
          {stats.last14.map((day) => (
            <div
              key={day.day}
              title={`${day.day}: ${day.count}`}
              style={{
                flex: 1,
                height: `${Math.max(day.count === 0 ? 2 : 6, (day.count / maxDay) * 100)}%`,
                background: day.count === 0 ? '#e0e0e0' : '#64b5f6',
                borderRadius: 3,
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#888' }}>
          <span>{stats.last14[0].day.slice(5)}</span>
          <span>{stats.last14[stats.last14.length - 1].day.slice(5)}</span>
        </div>
      </section>

      {stats.decks.length > 0 && (
        <section>
          <h3 style={heading}>{s.decksTitle}</h3>
          <div style={{ display: 'grid', gap: 12 }}>
            {stats.decks.map((deck) => (
              <div key={deck.name} style={{ borderBottom: '1px solid #ddd', paddingBottom: 8 }}>
                <button
                  type="button"
                  aria-expanded={expandedDeck === deck.name}
                  onClick={() => setExpandedDeck((current) => current === deck.name ? null : deck.name)}
                  style={{
                    width: '100%',
                    border: 0,
                    padding: 0,
                    background: 'transparent',
                    color: 'inherit',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{deck.name}</strong>
                    <span style={{ fontSize: 13, color: '#666' }}>
                      {s.deckProgress(deck.started, deck.total, deck.mastered)}
                    </span>
                  </span>
                </button>
                <div style={{ height: 10, background: '#eee', borderRadius: 5, overflow: 'hidden', marginTop: 4 }}>
                  <div
                    style={{
                      width: `${deck.total === 0 ? 0 : (deck.started / deck.total) * 100}%`,
                      height: '100%',
                      background: '#64b5f6',
                    }}
                  />
                </div>
                {expandedDeck === deck.name && (
                  <DeckDetails
                    languageCode={language.code}
                    deckName={deck.name}
                    onClose={() => setExpandedDeck(null)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function DeckDetails({
  languageCode,
  deckName,
  onClose,
}: {
  languageCode: string;
  deckName: string;
  onClose: () => void;
}) {
  const [words, setWords] = useState<DeckWordProgress[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setWords(null);
    setError(null);
    loadDeckProgress(languageCode, deckName).then(
      (result) => {
        if (!cancelled) setWords(result);
      },
      (cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : s.deckDetailsFailed);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [deckName, languageCode, retry]);

  if (error) {
    return (
      <div>
        <p role="alert" style={{ color: '#b00020' }}>{error}</p>
        <button type="button" onClick={() => setRetry((current) => current + 1)}>
          {s.deckDetailsRetry}
        </button>
      </div>
    );
  }
  if (!words) return <p>{s.deckDetailsLoading}</p>;

  return (
    <div style={{ overflowX: 'auto', marginTop: 12 }}>
      <table style={{ width: '100%', minWidth: 520, borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ textAlign: 'left', borderBottom: '1px solid #ddd' }}>
            <th scope="col" style={{ padding: 8 }}>{s.item}</th>
            <th scope="col" style={{ padding: 8 }}>{s.wordStage}</th>
            <th scope="col" style={{ padding: 8 }}>{s.spaceBox}</th>
            <th scope="col" style={{ padding: 8 }}>{s.nextLearnDate}</th>
          </tr>
        </thead>
        <tbody>
          {words.map(({ item, card }) => {
            const stage = getDeckWordStage(card);
            const stageLabel = {
              toLearn: s.toLearn,
              learning: s.stageLearning,
              reviewing: s.stageReviewing,
              mastered: s.stageMastered,
            }[stage];
            return (
              <tr key={item.id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: 8, verticalAlign: 'top' }}>
                  <strong>{item.term}</strong>
                  {item.pronunciation && <span style={{ color: '#666' }}> ({item.pronunciation})</span>}
                  <div style={{ color: '#555', marginTop: 2 }}>{item.meaning}</div>
                </td>
                <td style={{ padding: 8, verticalAlign: 'top' }}>{stageLabel}</td>
                <td style={{ padding: 8, verticalAlign: 'top' }}>
                  {card && card.reps > 0 ? s.boxNumber(card.box + 1) : ''}
                </td>
                <td style={{ padding: 8, verticalAlign: 'top' }}>
                  {stage === 'toLearn' ? '' : formatDate(card?.dueDate ?? null, '')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" onClick={onClose} style={{ marginTop: 12 }}>
        {s.hideDeckDetails}
      </button>
    </div>
  );
}

function formatDate(value: string | null, fallback: string): string {
  if (!value) return fallback;
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
    .format(new Date(year, month - 1, day));
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ border: '1px solid #ddd', borderRadius: 12, padding: 12 }}>
      <div style={{ fontSize: 13, color: '#666' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

const heading: CSSProperties = { margin: '0 0 8px', fontSize: 16 };
