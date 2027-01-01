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
      <header style={{ marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>{t.appTitle}</h1>
      </header>
      <nav
        aria-label={t.screenNavigation}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginBottom: 16 }}
      >
        {[
          { target: 'study' as const, label: t.study },
          { target: 'stats' as const, label: t.stats },
          { target: 'settings' as const, label: t.settings },
        ].map(({ target, label }) => {
          const selected = screen === target;
          return (
            <button
              key={target}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => setScreen(target)}
              style={{
                padding: '8px 10px',
                border: `1px solid ${selected ? '#444' : '#ddd'}`,
                borderRadius: 6,
                background: selected ? '#333' : '#fff',
                color: selected ? '#fff' : 'inherit',
                fontWeight: selected ? 600 : 400,
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </button>
          );
        })}
      </nav>
      <p>{t.signedInAs} {session.user.email ?? session.user.id}</p>
      {signOutError && <p role="alert">{t.authErrorPrefix}{signOutError}</p>}
      <button onClick={handleSignOut} disabled={isSigningOut}>
        {isSigningOut ? t.signingOut : t.signOut}
      </button>
      {languagesLoading && <p>{t.loading}</p>}
      {languagesError && <p role="alert">{t.authErrorPrefix}{languagesError}</p>}
      {!languagesLoading && screen === 'study' && activeLanguage && (
        <StudyScreen
          language={activeLanguage}
          languages={languages}
          onLanguageChange={(language) => void handleModeChange(language)}
        />
      )}
      {!languagesLoading && screen === 'stats' && activeLanguage && <StatsScreen language={activeLanguage} />}
      {!languagesLoading && screen === 'settings' && <SettingsScreen />}
    </main>
  );
}