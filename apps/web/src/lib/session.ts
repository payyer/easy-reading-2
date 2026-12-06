import type { sessionResponseSchema, User } from '@easyreading/shared';
import type { z } from 'zod';
import { create } from 'zustand';
import { ApiError } from './errors';

type SessionState = {
  user: User | null;
  accessToken: string | null;
  receivedAt: number;
  logoutVersion: number;
  status: 'loading' | 'ready' | 'unavailable';
  error: Error | null;
};
export const useSession = create<SessionState>(() => ({
  user: null,
  accessToken: null,
  receivedAt: 0,
  logoutVersion: 0,
  status: 'loading',
  error: null,
}));
// lib/ không biết feature nào. Feature auth gọi configureSession() lúc khởi động
// (xem features/auth/session-setup.ts) để cung cấp các lệnh HTTP và việc cần
// làm khi đăng xuất.
type SessionResult = z.infer<typeof sessionResponseSchema>;
type SessionBackend = {
  refresh: () => Promise<SessionResult>;
  signInWithGoogle: (credential: string) => Promise<SessionResult>;
  signOut: () => Promise<void>;
  onLogout?: () => void;
};
let backend: SessionBackend | null = null;
export function configureSession(next: SessionBackend) {
  backend = next;
}
function api(): SessionBackend {
  if (!backend)
    throw new Error(
      'Session chưa được cấu hình. Hãy import features/auth/session-setup khi khởi động.',
    );
  return backend;
}
let generation = 0;
let flight: Promise<boolean> | null = null;
export const sessionGeneration = () => generation;
const lockName = 'easyreading-session';
const eventKey = 'easyreading-session-event';
function announce(type: 'logout' | 'change') {
  try {
    localStorage.setItem(
      eventKey,
      JSON.stringify({ type, nonce: crypto.randomUUID() }),
    );
  } catch {
    /* Private browsing may disable storage. */
  }
}
function reset(explicitLogout = false) {
  generation++;
  useSession.setState({
    user: null,
    accessToken: null,
    receivedAt: 0,
    logoutVersion:
      useSession.getState().logoutVersion + (explicitLogout ? 1 : 0),
    status: 'ready',
    error: null,
  });
}
if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key !== eventKey || !event.newValue) return;
    let value: unknown;
    try {
      value = JSON.parse(event.newValue);
    } catch {
      return;
    }
    if (typeof value !== 'object' || !value || !('type' in value)) return;
    reset(value.type === 'logout');
    if (value.type === 'logout') backend?.onLogout?.();
    if (value.type === 'change') {
      useSession.setState({ status: 'loading' });
      const epoch = generation;
      void (flight ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => {
          if (epoch === generation) return refreshSession();
        })
        .catch(() => undefined);
    }
  });
const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
let localQueue: Promise<unknown> = Promise.resolve();
// Web Locks handles normal browsers. The fallback uses Lamport's bakery lock:
// only lock metadata is persisted; access and refresh tokens never enter storage.
async function fallbackLock<T>(work: () => Promise<T>): Promise<T> {
  const id = crypto.randomUUID();
  const prefix = 'easyreading-auth-lock:';
  const key = prefix + id;
  const peers = () => {
    const entries: {
      id: string;
      choosing: boolean;
      ticket: number;
      expires: number;
    }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i);
      if (!name?.startsWith(prefix)) continue;
      const value = JSON.parse(localStorage.getItem(name) ?? 'null') as
        (typeof entries)[number] | null;
      if (value && value.expires > Date.now()) entries.push(value);
    }
    return entries;
  };
  let ticket = 0;
  const write = (choosing: boolean) =>
    localStorage.setItem(
      key,
      JSON.stringify({ id, choosing, ticket, expires: Date.now() + 30000 }),
    );
  try {
    write(true);
  } catch {
    return work();
  }
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  try {
    ticket = Math.max(0, ...peers().map((p) => p.ticket)) + 1;
    write(false);
    heartbeat = setInterval(() => write(false), 5000);
    while (
      peers().some(
        (p) =>
          p.id !== id &&
          (p.choosing ||
            (p.ticket > 0 &&
              (p.ticket < ticket || (p.ticket === ticket && p.id < id)))),
      )
    )
      await delay(40);
    return await work();
  } finally {
    clearInterval(heartbeat);
    localStorage.removeItem(key);
  }
}
export function sessionLock<T>(work: () => Promise<T>): Promise<T> {
  const run = () =>
    navigator.locks?.request
      ? navigator.locks.request(lockName, work)
      : fallbackLock(work);
  const result = localQueue.then(run, run);
  localQueue = result.catch(() => undefined);
  return result;
}
export function refreshSession(): Promise<boolean> {
  if (flight) return flight;
  const epoch = generation;
  flight = sessionLock(async () => {
    if (epoch !== generation) return false;
    try {
      let result;
      for (let attempt = 0; ; attempt++) {
        try {
          result = await api().refresh();
          break;
        } catch (error) {
          if (
            !(error instanceof ApiError) ||
            error.code !== 'REFRESH_CONFLICT' ||
            attempt >= 2
          )
            throw error;
          await delay(100 * (attempt + 1));
        }
      }
      if (epoch !== generation) return false;
      const previous = useSession.getState().user;
      if (previous && previous.id !== result.data.user.id) generation++;
      useSession.setState({
        ...result.data,
        receivedAt: performance.now(),
        status: 'ready',
        error: null,
      });
      return true;
    } catch (error) {
      if (epoch !== generation) return false;
      if (error instanceof ApiError && error.status === 401) {
        reset();
        return false;
      }
      useSession.setState({
        status: useSession.getState().user ? 'ready' : 'unavailable',
        error:
          error instanceof Error ? error : new Error('Chưa mở lại được phiên'),
      });
      throw error;
    }
  }).finally(() => {
    flight = null;
  });
  // Bootstrap callers may deliberately leave retry to the user.
  void flight.catch(() => undefined);
  return flight;
}
export async function signIn(credential: string) {
  const epoch = ++generation;
  return sessionLock(async () => {
    const result = await api().signInWithGoogle(credential);
    if (epoch !== generation) return false;
    useSession.setState({
      ...result.data,
      receivedAt: performance.now(),
      status: 'ready',
      error: null,
    });
    announce('change');
    return true;
  });
}
export async function signOut() {
  // Invalidate old responses immediately, but keep the account and Profile
  // visible until the server confirms cookie clearing and family revocation.
  const epoch = ++generation;
  await sessionLock(async () => {
    await api().signOut();
    if (epoch !== generation) return;
    reset(true);
    api().onLogout?.();
    announce('logout');
  });
}
