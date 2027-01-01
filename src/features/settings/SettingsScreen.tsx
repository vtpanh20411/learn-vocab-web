import { useEffect, useState } from 'react';
import { t } from '../../i18n/en';
import { tDeckSettings as s } from '../../i18n/en.decks';
import { listLanguages, type Language } from '../../services/cardsRepo';
import DeckSettingsList from './DeckSettingsList';

export default function SettingsScreen() {
  const [languages, setLanguages] = useState<Language[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const availableLanguages = await listLanguages();
        if (!cancelled) setLanguages(availableLanguages);
      } catch (cause: unknown) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t.loadFailed);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <h2 style={{ marginTop: 0 }}>{t.settings}</h2>
      {error && <p role="alert" style={{ color: '#b00020' }}>{error}</p>}
      {!languages && !error && <p>{t.loading}</p>}
      {languages && (
        <div style={{ display: 'grid', gap: 20 }}>
          <p style={{ margin: 0 }}>{s.intro}</p>
          {languages.map((language) => (
            <section key={language.code}>
              <h3>{language.name}</h3>
              <DeckSettingsList languageCode={language.code} />
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
