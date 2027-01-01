import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getCurrentSession, onAuthStateChange } from '../../services/auth';

interface AuthState {
  session: Session | null;
  loading: boolean;
  error: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    session: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    let receivedAuthEvent = false;

    const unsubscribe = onAuthStateChange((session) => {
      receivedAuthEvent = true;
      if (active) setState({ session, loading: false, error: null });
    });

    void getCurrentSession()
      .then((session) => {
        if (active && !receivedAuthEvent) {
          setState({ session, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active && !receivedAuthEvent) {
          setState({ session: null, loading: false, error: errorMessage(error) });
        }
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return state;
}