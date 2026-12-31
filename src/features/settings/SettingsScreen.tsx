import { useEffect, useState } from 'react';
import { t } from '../../i18n/en';
import { getSettings } from '../../services/cardsRepo';
import DeckSettingsList from './DeckSettingsList';

export default function SettingsScreen() {
  const [languageCode, setLanguageCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const settings = await getSettings();
        if (!cancelled) setLanguageCode(settings.activeLanguage);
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
      {!languageCode && !error && <p>{t.loading}</p>}
      {languageCode && <DeckSettingsList languageCode={languageCode} />}
    </section>
  );
}
