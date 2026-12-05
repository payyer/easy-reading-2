import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { refreshSession, signIn, useSession } from '../session';
import { internalReturnPath } from '../auth-path';
import { attachGoogleButton, loadGoogleIdentity } from '../google-identity';
import { Badge, Button, Card, Mascot, Spark } from '../components';
export default function Auth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const target = internalReturnPath(params.get('returnTo'));
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const session = useSession();
  const canSignIn = session.status === 'ready' && !session.user;
  const container = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'signing-in' | 'error'
  >('loading');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!canSignIn || !clientId || !container.current) return;
    let active = true;
    let pending = false;
    let detach: (() => void) | undefined;
    const element = container.current;
    void loadGoogleIdentity()
      .then((sdk) => {
        if (!active) return;
        detach = attachGoogleButton(sdk, element, clientId, (response) => {
          if (!active || pending) return;
          if (!response.credential) {
            setError(
              'Google did not return a sign-in credential. Please try again.',
            );
            return;
          }
          pending = true;
          setStatus('signing-in');
          setError('');
          void signIn(response.credential)
            .then((accepted) => {
              if (active && accepted) navigate(target, { replace: true });
            })
            .catch((error: unknown) => {
              if (active)
                setError(
                  error instanceof Error
                    ? error.message
                    : 'Unable to sign in. Please try again.',
                );
            })
            .finally(() => {
              pending = false;
              if (active) setStatus('ready');
            });
        });
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (active) {
          setStatus('error');
          setError(
            error instanceof Error
              ? error.message
              : 'Unable to load Google sign-in.',
          );
        }
      });
    return () => {
      active = false;
      detach?.();
    };
  }, [canSignIn, clientId, retry, navigate, target]);
  if (session.status === 'ready' && session.user)
    return <Navigate to={target} replace />;
  return (
    <section className="login-page" aria-labelledby="login-title">
      <Card className="login-card">
        <div className="login-story">
          <Badge>YOUR NEXT CHAPTER</Badge>
          <h1 id="login-title">
            A little reading.
            <br />
            <span>All yours.</span>
          </h1>
          <p>
            Big stories are better when you can pick up right where you left
            off.
          </p>
          <ul className="login-benefits">
            <li>
              <span className="eyebrow" aria-hidden="true">
                01
              </span>
              <div>
                <strong>Keep your place</strong>
                <p>Your next chapter, ready when you are.</p>
              </div>
            </li>
            <li>
              <span className="eyebrow" aria-hidden="true">
                02
              </span>
              <div>
                <strong>Build your library</strong>
                <p>Save the books you want to come back to.</p>
              </div>
            </li>
          </ul>
          <div className="login-art" aria-hidden="true">
            <Spark />
            <Mascot />
            <p>One page at a time.</p>
          </div>
        </div>
        <div className="login-panel">
          <p className="eyebrow">MAKE YOURSELF AT HOME</p>
          <h2>Sign in with Google</h2>
          <p className="login-intro">
            One account. A reading space of your own.
          </p>
          <div className="login-signin">
            <div
              className="google-button-frame"
              aria-busy={
                session.status === 'loading' ||
                (canSignIn &&
                  !!clientId &&
                  (status === 'loading' || status === 'signing-in'))
              }
            >
              {canSignIn && clientId ? (
                <div
                  ref={container}
                  className="google-button-slot"
                  aria-label="Sign in with Google"
                  inert={status === 'signing-in'}
                />
              ) : (
                <p className="google-button-placeholder">
                  {session.status === 'loading'
                    ? 'Checking your session…'
                    : 'Sign-in unavailable'}
                </p>
              )}
            </div>
            <div className="login-feedback">
              {session.status === 'loading' ? (
                <p role="status">Restoring your session…</p>
              ) : session.status === 'unavailable' ? (
                <>
                  <p role="alert">
                    {session.error?.message ??
                      'Unable to check your session. Please retry.'}
                  </p>
                  <Button
                    onClick={() => void refreshSession().catch(() => undefined)}
                  >
                    Retry session
                  </Button>
                </>
              ) : !clientId ? (
                <p role="alert">
                  Google sign-in is not configured. Please contact the site
                  owner.
                </p>
              ) : (
                <>
                  <p role="status">
                    {status === 'loading'
                      ? 'Loading secure Google sign-in…'
                      : status === 'signing-in'
                        ? 'Signing in…'
                        : !error
                          ? 'Your reading adventure starts here.'
                          : ''}
                  </p>
                  {error && <p role="alert">{error}</p>}
                  {status === 'error' && (
                    <Button
                      onClick={() => {
                        setError('');
                        setStatus('loading');
                        setRetry((value) => value + 1);
                      }}
                    >
                      Retry Google sign-in
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="login-guest">
            <strong>Just here for a story?</strong>
            <p>Reading is free, and you don’t need an account.</p>
            <Link className="text-link" to="/books">
              Back to the bookshelf →
            </Link>
          </div>
          <p className="login-privacy">
            We use your Google name and email to create your account.{' '}
            <Link className="text-link" to="/about">
              About EasyReading & sources
            </Link>
          </p>
        </div>
      </Card>
    </section>
  );
}
