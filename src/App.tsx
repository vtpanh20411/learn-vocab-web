import { useEffect, useState } from 'react';
import LoginScreen from './features/auth/LoginScreen';
import { t } from './i18n/en';
import { signOut } from './services/auth';
import { useAuth } from './features/auth/useAuth';
import StudyScreen from './features/study/StudyScreen';
import StatsScreen from './features/stats/StatsScreen';
import SettingsScreen from './features/settings/SettingsScreen';
import { listLanguages, setActiveLanguage, type Language } from './services/cardsRepo';

export default function App() {
  const [mode, setMode] = useState('zh');
  const [screen, setScreen] = useState<'study' | 'stats' | 'settings'>('study');
  const [languages, setLanguages] = useState<Language[]>([]);
  const [languagesLoading, setLanguagesLoading] = useState(true);
  const [languagesError, setLanguagesError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const { session, loading, error } = useAuth();

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void listLanguages().then(
      (nextLanguages) => {
        if (cancelled) return;
        setLanguages(nextLanguages);
        setLanguagesLoading(false);
        const chinese = nextLanguages.find((language) => language.code === 'zh');
        if (chinese) setMode(chinese.code);
      },
      (cause: unknown) => {
        if (cancelled) return;
        setLanguagesError(cause instanceof Error ? cause.message : t.loadFailed);
        setLanguagesLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (loading) {
    return (
      <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
        <p>{t.checkingSession}</p>
      </main>
    );
  }

  if (!session) return <LoginScreen sessionError={error} />;

  async function handleSignOut() {
    setSignOutError(null);
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (cause: unknown) {
      setSignOutError(cause instanceof Error ? cause.message : t.unknownAuthError);
    } finally {
      setIsSigningOut(false);
    }
  }

  async function handleModeChange(language: Language) {
    setMode(language.code);
    try {
      await setActiveLanguage(language.code);
    } catch (cause: unknown) {
      setLanguagesError(cause instanceof Error ? cause.message : t.loadFailed);
    }
  }

  const activeLanguage = languages.find((language) => language.code === mode);

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>{t.appTitle}</h1>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            aria-expanded={optionsOpen}
            aria-controls="app-options"
            onClick={() => setOptionsOpen((open) => !open)}
          >
            {t.options}
          </button>
          {optionsOpen && (
            <div
              id="app-options"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                zIndex: 1,
                minWidth: 160,
                padding: 4,
                display: 'grid',
                gap: 4,
                background: '#fff',
                border: '1px solid #ddd',
                borderRadius: 6,
                boxShadow: '0 4px 12px #0002',
              }}
            >
              {[
                { target: 'study' as const, label: t.study },
                { target: 'stats' as const, label: t.stats },
                { target: 'settings' as const, label: t.settings },
              ].map(({ target, label }) => (
                <button
                  key={target}
                  type="button"
                  disabled={screen === target}
                  aria-current={screen === target ? 'page' : undefined}
                  onClick={() => {
                    setScreen(target);
                    setOptionsOpen(false);
                  }}
                  style={{ textAlign: 'left' }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>
      <p>{t.signedInAs} {session.user.email ?? session.user.id}</p>
      {signOutError && <p role="alert">{t.authErrorPrefix}{signOutError}</p>}
      <button onClick={handleSignOut} disabled={isSigningOut}>
        {isSigningOut ? t.signingOut : t.signOut}
      </button>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {languages.map((language) => (
          <button
            key={language.code}
            type="button"
            onClick={() => void handleModeChange(language)}
            disabled={mode === language.code}
          >
            {language.name}
          </button>
        ))}
      </div>
      {languagesLoading && <p>{t.loading}</p>}
      {languagesError && <p role="alert">{t.authErrorPrefix}{languagesError}</p>}
      {!languagesLoading && screen === 'study' && activeLanguage && <StudyScreen language={activeLanguage} />}
      {!languagesLoading && screen === 'stats' && activeLanguage && <StatsScreen language={activeLanguage} />}
      {!languagesLoading && screen === 'settings' && <SettingsScreen />}
    </main>
  );
}