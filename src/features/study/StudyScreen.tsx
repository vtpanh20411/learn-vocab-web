import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Rating } from '../../core';
import { dictionaryLink } from '../../lib/links';
import { speak } from '../../lib/speech';
import type { Language } from '../../services/cardsRepo';
import { t } from '../../i18n/en';
import { useSession, type CurrentCard } from './useSession';

export default function StudyScreen({
  language,
  languages,
  onLanguageChange,
}: {
  language: Language;
  languages: Language[];
  onLanguageChange: (language: Language) => void;
}) {
  return (
    <section>
      <div role="group" aria-label={t.selectStudyLanguage} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {languages.map((option) => (
          <button
            key={option.code}
            type="button"
            aria-pressed={language.code === option.code}
            disabled={language.code === option.code}
            onClick={() => onLanguageChange(option)}
          >
            {option.name}
          </button>
        ))}
      </div>
      <StudySession language={language} />
    </section>
  );
}

function StudySession({ language }: { language: Language }) {
  const s = useSession(language.code);

  if (s.status === 'loading') return <p>{t.loading}</p>;
  if (s.status === 'error') {
    return (
      <div>
        <p role="alert" style={{ color: '#b00020' }}>{s.error}</p>
        <button onClick={s.reload}>{t.retry}</button>
      </div>
    );
  }

  if (s.finished) {
    return (
      <div style={panel}>
        <h2>{s.total === 0 ? t.emptyQueue : t.doneTitle}</h2>
        {s.total > 0 && <p>{t.doneText(s.completed)}</p>}
        {s.noMoreNew && <p role="status">{t.noMoreNewWords}</p>}
        <button
          type="button"
          onClick={() => void s.loadMore()}
          disabled={s.loadingMore}
          style={{ marginTop: 12, padding: '10px 16px', fontSize: 16 }}
        >
          {s.loadingMore ? t.loading : t.learnMoreWords(s.newPerDay)}
        </button>
      </div>
    );
  }

  if (!s.current) {
    return (
      <div>
        <p role="alert" style={{ color: '#b00020' }}>{t.cardMissing}</p>
        <button onClick={s.reload}>{t.retry}</button>
      </div>
    );
  }

  return (
    <div>
      <p style={{ color: '#666', fontSize: 14 }}>
        {t.newLeft} {s.counts.newCards} · {t.reviewsLeft} {s.counts.reviews}
      </p>
      <FlashCard
        key={s.answers}
        current={s.current}
        language={language}
        busy={s.busy}
        onRate={s.rate}
      />
      {s.saveError && (
        <p role="alert" style={{ color: '#b00020' }}>{t.saveFailed}</p>
      )}
    </div>
  );
}

type Face = 'definition' | 'term';

function FlashCard(props: {
  current: CurrentCard;
  language: Language;
  busy: boolean;
  onRate: (rating: Rating) => void;
}) {
  const { current, language, busy, onRate } = props;
  const firstFace: Face = current.direction === 'meaning_to_term' ? 'definition' : 'term';
  const otherFace: Face = firstFace === 'definition' ? 'term' : 'definition';

  const [flipped, setFlipped] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const showing: Face = flipped ? otherFace : firstFace;

  function handleFlip() {
    if (!revealed) {
      setRevealed(true);
      setFlipped(true);
      if (otherFace === 'term') speak(current.item.term, language.ttsLang);
    } else {
      setFlipped((flippedNow) => !flippedNow);
    }
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleFlip();
    }
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label={revealed ? t.cardRevealed : t.tapToFlip}
        aria-pressed={revealed}
        onClick={handleFlip}
        onKeyDown={handleCardKeyDown}
        style={{ ...panel, cursor: 'pointer', minHeight: 220 }}
      >
        <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>
          {current.isNew ? t.newWord : showing === 'definition' ? t.definition : t.term}
        </div>
        {showing === 'definition' ? (
          <DefinitionFace current={current} />
        ) : (
          <TermFace current={current} language={language} />
        )}
        {!revealed && <p style={{ color: '#888', fontSize: 13 }}>{t.tapToFlip}</p>}
      </div>

      {revealed && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <RateButton label={t.forget} disabled={busy} onClick={() => onRate('forget')} />
          <RateButton label={t.hard} disabled={busy} onClick={() => onRate('hard')} />
          <RateButton label={t.easy} disabled={busy} onClick={() => onRate('easy')} />
        </div>
      )}
    </div>
  );
}

function DefinitionFace({ current }: { current: CurrentCard }) {
  return <div style={{ fontSize: 26 }}>{current.item.meaning}</div>;
}

function TermFace({ current, language }: { current: CurrentCard; language: Language }) {
  const { item, card } = current;
  const link = dictionaryLink(language.dictionaryUrl, item.term);

  return (
    <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
      <div style={{ fontSize: 44 }}>{item.term}</div>
      {item.pronunciation && <div style={{ fontSize: 22, color: '#c0392b' }}>{item.pronunciation}</div>}
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          speak(item.term, language.ttsLang);
        }}
      >
        {t.hear}
      </button>
      {item.example && (
        <p style={{ margin: 0 }}>
          <strong>{t.example}:</strong> {item.example}
        </p>
      )}
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
        >
          {t.dictionary}
        </a>
      )}
      <div style={{ fontSize: 13, color: '#666' }}>
        {current.isNew ? t.newWord : t.progress(card.reps, card.lapses, card.lastReviewed)}
      </div>
    </div>
  );
}

function RateButton(props: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      style={{ flex: 1, padding: 12, fontSize: 16 }}
    >
      {props.label}
    </button>
  );
}

const panel: CSSProperties = {
  border: '1px solid #ddd',
  borderRadius: 16,
  padding: 20,
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
};