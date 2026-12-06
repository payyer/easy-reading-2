import { describe, expect, it, vi } from 'vitest';

describe('session setup', () => {
  it('fails loudly when the auth feature was never registered', async () => {
    vi.resetModules();
    const fresh = await import('@/lib/session');
    await expect(fresh.refreshSession()).rejects.toThrow(/chưa được cấu hình/);
    await expect(fresh.signIn('credential')).rejects.toThrow(
      /chưa được cấu hình/,
    );
  });

  it('uses the registered auth backend and logout hook', async () => {
    vi.resetModules();
    const fresh = await import('@/lib/session');
    const onLogout = vi.fn();
    const signOut = vi.fn().mockResolvedValue(undefined);
    fresh.configureSession({
      refresh: vi.fn(),
      signInWithGoogle: vi.fn(),
      signOut,
      onLogout,
    });
    await fresh.signOut();
    expect(signOut).toHaveBeenCalledOnce();
    expect(onLogout).toHaveBeenCalledOnce();
  });
});
