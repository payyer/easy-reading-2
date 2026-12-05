import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { internalReturnPath } from './auth-path';
import { refreshSession, useSession } from './session';
import { Button, Skeleton } from './components';
export function SessionBootstrap() {
  const client = useQueryClient();
  const token = useSession((s) => s.accessToken);
  const receivedAt = useSession((s) => s.receivedAt);
  useEffect(() => {
    const unsubscribe = useSession.subscribe((state, previous) => {
      if (state.user?.id !== previous.user?.id) {
        void client.cancelQueries({ queryKey: ['admin'] });
        client.removeQueries({ queryKey: ['admin'] });
        void client.cancelQueries({ queryKey: ['user'] });
        client.removeQueries({ queryKey: ['user'] });
      }
    });
    void refreshSession().catch(() => undefined);
    return unsubscribe;
  }, [client]);
  useEffect(() => {
    if (!token) return;
    let lifetime = 15 * 60000;
    try {
      const payload = JSON.parse(
        atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')),
      ) as { exp?: number; iat?: number };
      if (typeof payload.exp === 'number' && typeof payload.iat === 'number') {
        const duration = (payload.exp - payload.iat) * 1000;
        if (Number.isFinite(duration) && duration > 60000)
          lifetime = Math.min(duration, lifetime);
      }
    } catch {
      /* The server remains responsible for validating JWTs. */
    }
    const refresh = () => {
      void refreshSession().catch(() => undefined);
    };
    const expires = receivedAt + lifetime;
    const visible = () => {
      if (
        document.visibilityState === 'visible' &&
        expires - performance.now() < 60000
      )
        refresh();
    };
    const timer = setTimeout(
      refresh,
      Math.max(1000, expires - performance.now() - 60000),
    );
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [token, receivedAt]);
  return null;
}
export function RequireSession({ children }: { children: ReactNode }) {
  const { user, status, error, logoutVersion } = useSession();
  const [logoutAtMount] = useState(logoutVersion);
  const location = useLocation();
  if (status === 'loading') return <Skeleton page />;
  if (status === 'unavailable')
    return (
      <div role="alert">
        <p>{error?.message ?? 'Unable to restore your session.'}</p>
        <Button onClick={() => void refreshSession().catch(() => undefined)}>
          Retry session
        </Button>
      </div>
    );
  if (!user)
    return (
      <Navigate
        to={
          logoutAtMount !== logoutVersion
            ? '/'
            : `/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`
        }
        replace
      />
    );
  return children;
}
export function RegisterRedirect() {
  const [params] = useSearchParams();
  return (
    <Navigate
      to={`/login?returnTo=${encodeURIComponent(internalReturnPath(params.get('returnTo')))}`}
      replace
    />
  );
}
