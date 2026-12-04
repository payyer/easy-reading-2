import { useEffect, useState } from 'react';
import { healthResponseSchema, type HealthResponse } from '@easyreading/shared';

type HealthState =
  | { status: 'loading' }
  | { status: 'ok'; data: HealthResponse }
  | { status: 'error'; message: string };

export default function App() {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`API returned HTTP ${response.status}.`);
        }
        const body: unknown = await response.json();
        const data = healthResponseSchema.parse(body);
        if (!controller.signal.aborted) setHealth({ status: 'ok', data });
      } catch (error: unknown) {
        if (!controller.signal.aborted) {
          setHealth({
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Unable to reach the API.',
          });
        }
      }
    }

    void checkHealth();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setHealth({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="border-b-[3px] border-ink">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-6">
          <a href="/" className="text-xl font-black tracking-tight sm:text-2xl">
            EasyReading<span className="text-grass">.</span>
          </a>
          <span className="border-2 border-ink bg-cream-dark px-3 py-2 text-xs font-bold uppercase tracking-[.12em]">
            Chapter 01
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
        <p className="mb-5 text-xs font-extrabold uppercase tracking-[.12em] text-wood">
          Big stories. Small steps.
        </p>
        <h1 className="max-w-3xl text-5xl leading-tight font-black tracking-tight sm:text-7xl">
          A little reading.
          <br />
          <span className="bg-sun px-2">A bigger world.</span>
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-relaxed">
          Classic stories, at your English level. We’re building a warmer way to
          grow your reading habit, one page at a time.
        </p>

        <section
          aria-labelledby="status-title"
          className="mt-12 grid gap-6 md:grid-cols-[1fr_2fr]"
        >
          <div className="border-[3px] border-ink bg-cream-dark p-6 shadow-[4px_4px_0_#141414]">
            <p className="text-xs font-extrabold uppercase tracking-[.12em]">
              01 / The beginning
            </p>
            <h2 className="mt-5 text-2xl font-extrabold">
              Every story starts somewhere.
            </h2>
            <p className="mt-4 leading-relaxed">
              Our first chapter: getting the foundations ready. The library is
              still on its way.
            </p>
          </div>

          <div className="border-[3px] border-ink bg-cream p-6 shadow-[4px_4px_0_#141414] sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-[.12em]">
              02 / Connection check
            </p>
            <h2 id="status-title" className="mt-5 text-2xl font-extrabold">
              Are we ready to turn the page?
            </h2>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="mt-4 min-h-20 break-words leading-relaxed"
            >
              {health.status === 'loading' && <p>Checking the connection…</p>}
              {health.status === 'ok' && (
                <p>
                  <span className="font-bold text-grass">Connected.</span> API
                  status: {health.data.status}. Our first chapter is up and
                  running.
                </p>
              )}
              {health.status === 'error' && (
                <p>
                  <span className="font-bold text-danger">
                    Connection unavailable.
                  </span>{' '}
                  {health.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={retry}
              disabled={health.status === 'loading'}
              className="mt-5 rounded-sm border-[3px] border-ink bg-sun px-6 py-3 font-extrabold text-ink shadow-[4px_4px_0_#141414] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-orange hover:shadow-[6px_6px_0_#141414] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ink active:translate-x-1 active:translate-y-1 active:shadow-none disabled:cursor-wait disabled:opacity-60 motion-reduce:transform-none motion-reduce:transition-none"
            >
              {health.status === 'loading' ? 'Checking…' : 'Check again'}
            </button>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-6 pb-8 text-sm text-wood">
        EasyReading · One page at a time.
      </footer>
    </div>
  );
}
