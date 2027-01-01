import { useState } from 'react';
import { t } from '../../i18n/en';
import { signInWithGoogle } from '../../services/auth';

interface LoginScreenProps {
  sessionError: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : t.unknownAuthError;
}

export default function LoginScreen({ sessionError }: LoginScreenProps) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  async function handleSignIn() {
    setSignInError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error: unknown) {
      setSignInError(errorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }

  const error = signInError ?? sessionError;

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
      <h1>{t.signInTitle}</h1>
      <p>{t.signInDescription}</p>
      {error && <p role="alert">{t.authErrorPrefix}{error}</p>}
      <button onClick={handleSignIn} disabled={isSigningIn}>
        {isSigningIn ? t.signingIn : t.signInWithGoogle}
      </button>
    </main>
  );
}