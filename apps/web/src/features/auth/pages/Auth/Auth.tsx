import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { refreshSession, signIn, useSession } from '@/lib/session';
import { internalReturnPath } from '@/features/auth/auth-path';
import {
  attachGoogleButton,
  loadGoogleIdentity,
} from '@/features/auth/google-identity';
import { LoginStory } from './partials/LoginStory';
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
            setError('Google chưa gửi thông tin đăng nhập. Bạn thử lại nhé.');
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
                    : 'Chưa đăng nhập được. Bạn thử lại nhé.',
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
              : 'Chưa mở được đăng nhập Google.',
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
    <section
      className="max-w-256 mx-auto my-[clamp(0rem,_2vw,_2rem)]"
      aria-labelledby="login-title"
    >
      <Card
        padding="none"
        tone="sunk"
        className="grid md:grid-cols-[0.95fr_1.05fr]"
      >
        <LoginStory />
        <div className="min-w-0 flex flex-col justify-center p-[clamp(1.25rem,_3vw,_2.5rem)] [&_h2]:my-3 handheld:p-5">
          <p className="group/eyebrow text-ui font-normal tracking-normal font-pixel-vi leading-6">
            Góc đọc sách của bạn
          </p>
          <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
            Đăng nhập với Google
          </h2>
          <p className="text-base leading-intro">
            Một tài khoản, một góc đọc riêng.
          </p>
          <div className="mt-8">
            <div
              className="border-2 border-outline bg-paper p-3"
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
                  className="w-full min-h-11 flex justify-center items-center"
                  aria-label="Đăng nhập với Google"
                  inert={status === 'signing-in'}
                />
              ) : (
                <p className="w-full min-h-11 flex justify-center items-center text-base font-bold text-center leading-inherit">
                  {session.status === 'loading'
                    ? 'Đang kiểm tra phiên…'
                    : 'Chưa thể đăng nhập'}
                </p>
              )}
            </div>
            <div className="min-h-16 pt-4 flex flex-col items-start text-base leading-copy [&_[role='alert']]:text-danger gap-3">
              {session.status === 'loading' ? (
                <p role="status">Đang mở lại phiên của bạn…</p>
              ) : session.status === 'unavailable' ? (
                <>
                  <p role="alert">
                    {session.error?.message ??
                      'Chưa kiểm tra được phiên. Bạn thử lại nhé.'}
                  </p>
                  <Button
                    onClick={() => void refreshSession().catch(() => undefined)}
                  >
                    Thử kết nối lại
                  </Button>
                </>
              ) : !clientId ? (
                <p role="alert">
                  Chưa thiết lập đăng nhập Google. Bạn liên hệ quản trị nhé.
                </p>
              ) : (
                <>
                  <p role="status">
                    {status === 'loading'
                      ? 'Đang mở đăng nhập Google…'
                      : status === 'signing-in'
                        ? 'Đang đăng nhập…'
                        : !error
                          ? 'Bắt đầu hành trình đọc cùng Mọt nhé.'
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
                      Thử đăng nhập lại
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="border-t-2 border-t-ink pt-6 text-base leading-intro [&_strong]:font-black">
            <strong>Bạn muốn đọc ngay?</strong>
            <p>Bạn có thể đọc miễn phí, không cần tài khoản.</p>
            <TextLink className="inline-block mt-3" to={paths.books}>
              Về kệ sách →
            </TextLink>
          </div>
          <p className="mt-6 text-base leading-intro">
            Tên và email Google được dùng để tạo tài khoản của bạn.{' '}
            <TextLink to={paths.about}>Về EasyReading và nguồn sách</TextLink>
          </p>
        </div>
      </Card>
    </section>
  );
}
