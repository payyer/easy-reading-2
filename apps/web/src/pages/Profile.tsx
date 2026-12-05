import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  levelSchema,
  profilePatchSchema,
  userResponseSchema,
} from '@easyreading/shared';
import { request } from '../api';
import { useSession, signOut, sessionGeneration } from '../session';
import { Badge, Button, Card } from '../components';
export default function Profile() {
  const navigate = useNavigate();
  const user = useSession((s) => s.user)!;
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const parsed = profilePatchSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => i.message).join('. '));
      return;
    }
    const epoch = sessionGeneration();
    setBusy(true);
    try {
      const result = await request('/me', userResponseSchema, undefined, {
        method: 'PATCH',
        body: JSON.stringify(parsed.data),
      });
      if (epoch === sessionGeneration()) {
        useSession.setState({ user: result.data });
        setMessage('Profile saved.');
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save profile',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="profile-page">
      <Badge>YOUR READING SPACE</Badge>
      <h1>Your profile</h1>
      <p className="profile-intro">
        Make the next chapter feel like yours. Choose how your name and reading
        level appear.
      </p>
      <Card className="profile-card">
        <p className="eyebrow">SIGNED IN WITH GOOGLE</p>
        <p className="profile-email">{user.email}</p>
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          <label>
            Display name
            <input
              className="input"
              name="displayName"
              defaultValue={user.displayName}
              maxLength={80}
              required
            />
          </label>
          <label>
            Default reading level
            <select
              className="input"
              name="preferredLevel"
              defaultValue={user.preferredLevel}
            >
              {levelSchema.options.map((l) => (
                <option key={l} value={l}>
                  {l[0] + l.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save profile'}
          </Button>
          <div className="profile-feedback">
            <p role="status">{message}</p>
            {error && <p role="alert">{error}</p>}
          </div>
        </form>
        <div className="profile-logout">
          <p>Your reading place and library stay saved when you log out.</p>
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError('');
              void signOut()
                .then(() => navigate('/', { replace: true }))
                .catch((error: Error) =>
                  setError(
                    `You are still signed in. ${error.message} Please retry logout.`,
                  ),
                )
                .finally(() => setBusy(false));
            }}
          >
            Log out
          </Button>
        </div>
      </Card>
    </section>
  );
}
