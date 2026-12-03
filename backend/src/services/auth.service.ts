import { createHash, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Credentials } from '../config.js';
import { AuthenticationError } from '../domain/errors.js';
import type { Clock } from './order.service.js';

export const TOKEN_TTL_SECONDS = 60 * 60;
export const TOKEN_ALGORITHM = 'HS256';

export const INVALID_CREDENTIALS_MESSAGE = 'Invalid username or password';
export const INVALID_TOKEN_MESSAGE = 'Invalid or expired token';

export interface LoginResult {
  token: string;
  /** ISO 8601 time the token stops being accepted. */
  expiresAt: string;
}

export interface AuthService {
  /** Throws AuthenticationError with a generic message on any mismatch. */
  login(username: string, password: string): Promise<LoginResult>;
  /** Returns the token's subject. Throws AuthenticationError if it is not valid now. */
  verify(token: string): Promise<string>;
}

export interface AuthServiceDeps {
  jwtSecret: string;
  /** The single demo user. Undefined disables sign-in. */
  credentials?: Credentials;
  clock: Clock;
}

/** Fixed-length digests, so timingSafeEqual works for inputs of any length. */
function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function sameValue(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

export function createAuthService({ jwtSecret, credentials, clock }: AuthServiceDeps): AuthService {
  const key = new TextEncoder().encode(jwtSecret);

  return {
    async login(username, password) {
      // Both comparisons always run, also when no user is configured, so the
      // response time doesn't show which part was wrong.
      const usernameMatches = sameValue(username, credentials?.username ?? '');
      const passwordMatches = sameValue(password, credentials?.password ?? '');
      if (credentials === undefined || !(usernameMatches && passwordMatches)) {
        throw new AuthenticationError(INVALID_CREDENTIALS_MESSAGE);
      }

      const issuedAt = Math.floor(clock().getTime() / 1000);
      const expiresAt = issuedAt + TOKEN_TTL_SECONDS;
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: TOKEN_ALGORITHM })
        .setSubject(credentials.username)
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiresAt)
        .sign(key);
      return { token, expiresAt: new Date(expiresAt * 1000).toISOString() };
    },

    async verify(token) {
      let subject: string | undefined;
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: [TOKEN_ALGORITHM],
          currentDate: clock(),
        });
        subject = payload.sub;
      } catch {
        throw new AuthenticationError(INVALID_TOKEN_MESSAGE);
      }
      // Only the configured user's tokens count, so removing the user stops writes at once.
      if (credentials === undefined || subject !== credentials.username) {
        throw new AuthenticationError(INVALID_TOKEN_MESSAGE);
      }
      return subject;
    },
  };
}
