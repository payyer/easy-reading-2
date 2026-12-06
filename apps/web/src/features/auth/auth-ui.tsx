import { paths } from '@/lib/paths';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Skeleton } from '@/components/Skeleton';
import { refreshSession, useSession } from '@/lib/session';
import { internalReturnPath } from './auth-path';
export function SessionBootstrap() {
  const client = useQueryClient();
  const token = useSession((s) => s.accessToken);
  const receivedAt = useSession((s) => s.receivedAt);
  useEffect(() => {
    const unsubscribe = useSession.subscribe((state, previous) => {
      if (state.user?.id !== previous.user?.id) {
        void client.cancelQueries({ queryKey: queryKeys.admin.all });
        client.removeQueries({ queryKey: queryKeys.admin.all });
        void client.cancelQueries({ queryKey: queryKeys.user.all });
        client.removeQueries({ queryKey: queryKeys.user.all });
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
        <p>{error?.message ?? 'Chưa mở lại được phiên. Bạn thử lại nhé.'}</p>
        <Button onClick={() => void refreshSession().catch(() => undefined)}>
          Thử kết nối lại
        </Button>
      </div>
    );
  if (!user)
    return (
      <Navigate
        to={
          logoutAtMount !== logoutVersion
            ? paths.home
            : paths.login(location.pathname + location.search)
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
      to={paths.login(internalReturnPath(params.get('returnTo')))}
      replace
    />
  );
}
