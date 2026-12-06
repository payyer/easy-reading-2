import { progressResponseSchema } from '@easyreading/shared';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { request } from '@/lib/api';
import { sessionGeneration, useSession } from '@/lib/session';

export function articlePercent(
  element: HTMLElement,
  scrollY = window.scrollY,
  viewport = window.innerHeight,
) {
  const rect = element.getBoundingClientRect();
  const top = rect.top + window.scrollY;
  const distance = rect.height - viewport;
  if (distance <= 0) return rect.top <= viewport ? 100 : 0;
  return Math.max(0, Math.min(100, ((scrollY - top) / distance) * 100));
}
export function useReadingProgress(
  chapterId: string,
  article: RefObject<HTMLElement | null>,
) {
  const userId = useSession((s) => s.user?.id);
  const client = useQueryClient();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const restoreAttempt = useRef(0);
  const moved = useRef(false);
  // Track movement even while session bootstrap is pending (the save effect
  // below is disabled for guests). Mounting at an existing scroll position also
  // means the browser/reader has already chosen a place we must not yank.
  useEffect(() => {
    const initialScroll = window.scrollY;
    moved.current = initialScroll > 0;
    const track = () => {
      moved.current ||= window.scrollY !== initialScroll;
    };
    window.addEventListener('scroll', track, { passive: true });
    return () => window.removeEventListener('scroll', track);
  }, [chapterId]);
  useEffect(() => {
    const element = article.current;
    if (!userId || !element) return;
    const epoch = sessionGeneration();
    const attempt = ++restoreAttempt.current;
    let active = true;
    let ready = false;
    let touched = moved.current || window.scrollY > 0;
    const initialScroll = window.scrollY;
    let lastScroll = initialScroll;
    let dirty = false;
    let percent = 0;
    let revision = 0;
    let writing: { revision: number; controller: AbortController } | null =
      null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const abort = new AbortController();
    const sameSession = () =>
      epoch === sessionGeneration() &&
      useSession.getState().user?.id === userId;
    const invalidate = () => {
      void client.invalidateQueries({
        queryKey: queryKeys.user.continueReading(userId!),
      });
    };
    const save = async (flushing = false) => {
      if (!ready || !dirty || !sameSession() || (writing && !flushing)) return;
      const accessToken = useSession.getState().accessToken;
      if (!accessToken) return;
      const currentRevision = ++revision;
      // A newer unload snapshot supersedes the older write. Abort its client
      // continuation, particularly a delayed 401 -> refresh -> retry, so that it
      // cannot resend the older percent after this newer snapshot. A write the
      // server already accepted cannot be recalled by the browser.
      writing?.controller.abort();
      const controller = new AbortController();
      writing = { revision: currentRevision, controller };
      dirty = false;
      const options = {
        method: 'PUT',
        keepalive: true,
        body: JSON.stringify({ progressPercent: percent }),
      };
      try {
        if (flushing) {
          // Unloading cannot wait for a refresh round trip.
          const response = await fetch(`/api/me/progress/${chapterId}`, {
            ...options,
            signal: controller.signal,
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
          });
          if (!response.ok) throw new Error('Chưa lưu được tiến độ');
        } else
          await request(
            `/me/progress/${chapterId}`,
            progressResponseSchema,
            controller.signal,
            options,
          );
        if (currentRevision !== revision || !sameSession()) return;
        if (active) setError('');
        invalidate();
      } catch {
        if (currentRevision !== revision || !sameSession()) return;
        dirty = true;
        if (active && sameSession())
          setError('Trang đọc chưa đồng bộ. Mọt sẽ thử lại khi chương vẫn mở.');
      } finally {
        if (writing?.revision === currentRevision) writing = null;
      }
    };
    // All writes use keepalive, including a normal in-flight write whose dirty
    // flag is already clear. Do not duplicate it unless a newer position exists.
    const flush = () => {
      void save(true);
    };
    const scroll = () => {
      if (!ready) {
        touched ||= window.scrollY !== initialScroll;
        return;
      }
      if (window.scrollY === lastScroll) return;
      lastScroll = window.scrollY;
      percent = articlePercent(element);
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(() => void save(), 600);
    };
    const hidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    const interval = setInterval(() => void save(), 3000);
    void request(
      `/me/progress/${chapterId}`,
      progressResponseSchema,
      abort.signal,
    )
      .then(async (result) => {
        await document.fonts?.ready;
        if (!active || !sameSession() || attempt !== restoreAttempt.current)
          return;
        setError('');
        const saved = result.data?.progressPercent ?? 0;
        touched ||= moved.current;
        const rect = element.getBoundingClientRect();
        if (!touched && saved > 0 && rect.height > window.innerHeight) {
          window.scrollTo({
            top:
              rect.top +
              window.scrollY +
              ((rect.height - window.innerHeight) * saved) / 100,
            behavior: 'instant',
          });
        }
        percent = Math.max(
          saved,
          !touched && rect.height <= window.innerHeight ? 100 : saved,
        );
        ready = true;
        lastScroll = window.scrollY;
        // A pre-restore scroll opts out of jumping, not out of protecting the
        // stored value. Only a subsequent scroll may save the current position.
        dirty = !touched && percent !== saved;
        if (dirty) void save();
      })
      .catch((error: unknown) => {
        if (
          active &&
          !(error instanceof DOMException && error.name === 'AbortError')
        )
          setError(
            'Chưa tải được trang đã lưu. Mọt tạm dừng lưu để giữ chỗ cho bạn.',
          );
      });
    return () => {
      flush();
      active = false;
      abort.abort();
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [chapterId, userId, article, client, retry]);
  return { error, retry: () => setRetry((value) => value + 1) };
}
