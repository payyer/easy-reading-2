import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ keys: vi.fn(), verify: vi.fn() }));
vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    getFederatedSignonCertsAsync = mock.keys;
    verifySignedJwtWithCertsAsync = mock.verify;
  },
}));
import { GoogleIdTokenVerifier } from './google-verifier';
const now = 1700000000000;
const claims = {
  sub: 'google-subject',
  email: ' Reader@Example.COM ',
  email_verified: true,
  name: 'Reader',
  aud: 'web-client',
  iss: 'https://accounts.google.com',
  exp: now / 1000 + 900,
};
const adapter = () =>
  new GoogleIdTokenVerifier('web-client', undefined, () => now);
beforeEach(() => {
  mock.keys.mockReset().mockResolvedValue({ certs: { key: 'public-key' } });
  mock.verify.mockReset().mockResolvedValue({ getPayload: () => claims });
});
describe('Google library verifier adapter', () => {
  it('verifies the signed JWT with Google certificates, audience and permitted issuers, and maps public claims', async () => {
    expect(await adapter().verify('header.payload.signature')).toEqual({
      sub: 'google-subject',
      email: 'reader@example.com',
      name: 'Reader',
    });
    expect(mock.verify).toHaveBeenCalledWith(
      'header.payload.signature',
      { key: 'public-key' },
      'web-client',
      ['accounts.google.com', 'https://accounts.google.com'],
    );
  });
  it.each([
    { exp: now / 1000 - 1 },
    { exp: now / 1000 },
    { aud: 'another-client' },
    { email_verified: false },
    { email_verified: 'true' },
    { sub: '' },
    { sub: undefined },
    { email: undefined },
    { iss: 'https://evil.example' },
  ])(
    'rejects invalid, expired, wrong-audience or unverified claims generically: %j',
    async (patch) => {
      mock.verify.mockResolvedValue({
        getPayload: () => ({ ...claims, ...patch }),
      });
      await expect(
        adapter().verify('header.payload.signature'),
      ).rejects.toMatchObject({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Unable to verify Google sign-in',
      });
    },
  );
  it('maps signature/library validation failures to a generic 401 without exposing the token', async () => {
    mock.verify.mockRejectedValue(
      new Error('Signature invalid: private-token-contents'),
    );
    await expect(
      adapter().verify('header.payload.signature'),
    ).rejects.toMatchObject({
      status: 401,
      message: 'Unable to verify Google sign-in',
    });
  });
  it('rejects malformed tokens before requesting keys', async () => {
    await expect(adapter().verify('invalid')).rejects.toMatchObject({
      status: 401,
    });
    expect(mock.keys).not.toHaveBeenCalled();
  });
  it('maps Google key retrieval failures to 503, never to 401', async () => {
    mock.keys.mockRejectedValue(new Error('DNS or timeout details'));
    await expect(
      adapter().verify('header.payload.signature'),
    ).rejects.toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Google sign-in is temporarily unavailable. Please try again.',
    });
    expect(mock.verify).not.toHaveBeenCalled();
  });
  it('reports missing configuration without contacting Google', async () => {
    await expect(
      new GoogleIdTokenVerifier().verify('header.payload.signature'),
    ).rejects.toMatchObject({
      status: 503,
      message: 'Google sign-in is not configured',
    });
    expect(mock.keys).not.toHaveBeenCalled();
  });
  it('accepts the alternate Google issuer and an absent name', async () => {
    mock.verify.mockResolvedValue({
      getPayload: () => ({
        ...claims,
        name: undefined,
        iss: 'accounts.google.com',
      }),
    });
    expect(await adapter().verify('header.payload.signature')).toEqual({
      sub: 'google-subject',
      email: 'reader@example.com',
    });
  });
});
