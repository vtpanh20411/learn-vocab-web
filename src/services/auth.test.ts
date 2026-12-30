import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { signInWithOAuth } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: { auth: { signInWithOAuth } },
}));

import { signInWithGoogle } from './auth';

describe('signInWithGoogle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('window', { location: { origin: 'https://flashcards.example' } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts Google OAuth and redirects back to the app', async () => {
    signInWithOAuth.mockResolvedValue({ error: null });

    await expect(signInWithGoogle()).resolves.toBeUndefined();

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://flashcards.example' },
    });
  });

  it('surfaces errors from Supabase Auth', async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: 'Provider is not enabled' } });

    await expect(signInWithGoogle()).rejects.toThrow('Provider is not enabled');
  });
});
