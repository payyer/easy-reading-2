import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { ApiError } from '../middleware/http';

export interface GoogleIdentity {
  sub: string;
  email: string;
  name?: string;
}
export interface GoogleVerifier {
  verify(credential: string): Promise<GoogleIdentity>;
}
const claimsSchema = z.object({
  sub: z.string().trim().min(1).max(255),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  email_verified: z.literal(true),
  name: z.string().optional(),
  aud: z.string(),
  iss: z.enum(['accounts.google.com', 'https://accounts.google.com']),
  exp: z.number().finite(),
});
export const invalidGoogleToken = () =>
  new ApiError(401, 'UNAUTHORIZED', 'Unable to verify Google sign-in');
/** Separate key retrieval from token verification so an upstream outage never
 * masquerades as invalid credentials (and never logs library errors/tokens). */
export class GoogleIdTokenVerifier implements GoogleVerifier {
  constructor(
    private readonly clientId?: string,
    private readonly client = new OAuth2Client(),
    private readonly now = () => Date.now(),
  ) {}
  async verify(credential: string): Promise<GoogleIdentity> {
    if (!this.clientId)
      throw new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Google sign-in is not configured',
      );
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential))
      throw invalidGoogleToken();
    let keys;
    try {
      keys = await this.client.getFederatedSignonCertsAsync();
    } catch {
      throw new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Google sign-in is temporarily unavailable. Please try again.',
      );
    }
    try {
      const ticket = await this.client.verifySignedJwtWithCertsAsync(
        credential,
        keys.certs,
        this.clientId,
        ['accounts.google.com', 'https://accounts.google.com'],
      );
      const claims = claimsSchema.parse(ticket.getPayload());
      // The library allows a clock-skew grace; our contract requires unexpired tokens.
      if (claims.aud !== this.clientId || claims.exp * 1000 <= this.now())
        throw invalidGoogleToken();
      return {
        sub: claims.sub,
        email: claims.email,
        ...(claims.name !== undefined ? { name: claims.name } : {}),
      };
    } catch {
      throw invalidGoogleToken();
    }
  }
}
