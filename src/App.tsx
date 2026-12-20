import { useState } from 'react';
import LoginScreen from './LoginScreen';
import { t } from './i18n/en';
import { signOut } from './services/auth';
import { useAuth } from './useAuth';

type Mode = 'zh' | 'en';

export default function App() {
  const [mode, setMode] = useState<Mode>('zh');
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const { session, loading, error } = useAuth();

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

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
      <h1>{t.appTitle}</h1>
      <p>{t.signedInAs} {session.user.email ?? session.user.id}</p>
      {signOutError && <p role="alert">{t.authErrorPrefix}{signOutError}</p>}
      <button onClick={handleSignOut} disabled={isSigningOut}>
        {isSigningOut ? t.signingOut : t.signOut}
      </button>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setMode('zh')} disabled={mode === 'zh'}>
          {t.modeChinese}
        </button>
        <button onClick={() => setMode('en')} disabled={mode === 'en'}>
          {t.modeEnglish}
        </button>
      </div>
      <p>{mode === 'zh' ? t.chinesePlaceholder : t.comingSoon}</p>
    </main>
  );
}