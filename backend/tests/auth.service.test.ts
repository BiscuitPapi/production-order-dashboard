import { SignJWT, decodeJwt, decodeProtectedHeader } from 'jose';
import { AuthenticationError } from '../src/domain/errors.js';
import {
  INVALID_CREDENTIALS_MESSAGE,
  INVALID_TOKEN_MESSAGE,
  TOKEN_TTL_SECONDS,
  createAuthService,
  type AuthService,
} from '../src/services/auth.service.js';
import { TEST_AUTH, TEST_PASSWORD, TEST_SECRET, TEST_USERNAME } from './helpers/auth.js';

const NOW = new Date('2026-06-15T10:00:00.000Z');
const NOW_SECONDS = NOW.getTime() / 1000;

function serviceAt(time: Date): AuthService {
  return createAuthService({ ...TEST_AUTH, clock: () => time });
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

async function expectRejected(promise: Promise<unknown>, message: string): Promise<void> {
  await expect(promise).rejects.toThrow(AuthenticationError);
  await expect(promise).rejects.toThrow(message);
}

describe('auth service: login', () => {
  it('issues an HS256 token for the demo user, valid for one hour', async () => {
    const { token, expiresAt } = await serviceAt(NOW).login(TEST_USERNAME, TEST_PASSWORD);

    expect(decodeProtectedHeader(token)).toEqual({ alg: 'HS256' });
    expect(decodeJwt(token)).toEqual({
      sub: TEST_USERNAME,
      iat: NOW_SECONDS,
      exp: NOW_SECONDS + TOKEN_TTL_SECONDS,
    });
    expect(expiresAt).toBe('2026-06-15T11:00:00.000Z');
  });

  it.each([
    ['wrong password', TEST_USERNAME, 'wrong-password'],
    ['wrong username', 'someone-else', TEST_PASSWORD],
    ['both wrong', 'someone-else', 'wrong-password'],
    ['password as a prefix', TEST_USERNAME, TEST_PASSWORD.slice(0, -1)],
    ['different case', TEST_USERNAME.toUpperCase(), TEST_PASSWORD],
  ])('rejects %s with the same generic message', async (_label, username, password) => {
    await expectRejected(serviceAt(NOW).login(username, password), INVALID_CREDENTIALS_MESSAGE);
  });

  it('always fails when no demo user is configured', async () => {
    const service = createAuthService({ jwtSecret: TEST_SECRET, clock: () => NOW });

    await expectRejected(service.login('', ''), INVALID_CREDENTIALS_MESSAGE);
    await expectRejected(service.login(TEST_USERNAME, TEST_PASSWORD), INVALID_CREDENTIALS_MESSAGE);
  });
});

describe('auth service: verify', () => {
  it('accepts its own token until it expires, using the injected clock', async () => {
    const { token } = await serviceAt(NOW).login(TEST_USERNAME, TEST_PASSWORD);

    await expect(serviceAt(new Date(NOW.getTime() + 59 * 60_000)).verify(token)).resolves.toBe(
      TEST_USERNAME,
    );
  });

  it('rejects an expired token (fixed clock, one hour and one second later)', async () => {
    const { token } = await serviceAt(NOW).login(TEST_USERNAME, TEST_PASSWORD);
    const later = new Date(NOW.getTime() + (TOKEN_TTL_SECONDS + 1) * 1000);

    await expectRejected(serviceAt(later).verify(token), INVALID_TOKEN_MESSAGE);
  });

  it('rejects a token signed with another secret', async () => {
    const other = createAuthService({
      ...TEST_AUTH,
      jwtSecret: 'another-secret-another-secret-another-1',
      clock: () => NOW,
    });
    const { token } = await other.login(TEST_USERNAME, TEST_PASSWORD);

    await expectRejected(serviceAt(NOW).verify(token), INVALID_TOKEN_MESSAGE);
  });

  it('rejects an unsigned token (alg none)', async () => {
    const token = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({
      sub: TEST_USERNAME,
      iat: NOW_SECONDS,
      exp: NOW_SECONDS + 60,
    })}.`;

    await expectRejected(serviceAt(NOW).verify(token), INVALID_TOKEN_MESSAGE);
  });

  it('rejects a tampered payload', async () => {
    const { token } = await serviceAt(NOW).login(TEST_USERNAME, TEST_PASSWORD);
    const [header, , signature] = token.split('.');
    const tampered = `${header}.${base64url({ sub: 'admin', iat: NOW_SECONDS, exp: NOW_SECONDS + 60 })}.${signature}`;

    await expectRejected(serviceAt(NOW).verify(tampered), INVALID_TOKEN_MESSAGE);
  });

  it('rejects a validly signed token for another subject', async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('someone-else')
      .setIssuedAt(NOW_SECONDS)
      .setExpirationTime(NOW_SECONDS + 60)
      .sign(new TextEncoder().encode(TEST_SECRET));

    await expectRejected(serviceAt(NOW).verify(token), INVALID_TOKEN_MESSAGE);
  });

  it('rejects every token once the demo user is removed', async () => {
    const { token } = await serviceAt(NOW).login(TEST_USERNAME, TEST_PASSWORD);
    const noUser = createAuthService({ jwtSecret: TEST_SECRET, clock: () => NOW });

    await expectRejected(noUser.verify(token), INVALID_TOKEN_MESSAGE);
  });

  it.each(['', 'not-a-jwt', 'a.b.c'])('rejects malformed token %j', async (token) => {
    await expectRejected(serviceAt(NOW).verify(token), INVALID_TOKEN_MESSAGE);
  });
});
