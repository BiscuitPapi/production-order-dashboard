import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/orders';
import { jsonResponse } from '../test/fixtures';
import {
  SESSION_EXPIRED_MESSAGE,
  SESSION_STORAGE_KEY,
  SIGNED_OUT_MESSAGE,
  useAuthStore,
} from './auth';

const NOW = new Date('2026-12-04T10:00:00.000Z');
const LATER = '2026-12-04T11:00:00.000Z';
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubGlobal('fetch', fetchMock);
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

function stored(): unknown {
  const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
}

describe('auth store', () => {
  it('starts signed out', () => {
    const auth = useAuthStore();

    expect(auth.isSignedIn).toBe(false);
    expect(auth.token).toBeNull();
    expect(auth.username).toBe('');
    expect(auth.signInOpen).toBe(false);
  });

  it('signs in, keeps the token in the store and sessionStorage, and announces it', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ token: 'test-token', expiresAt: LATER }));
    const auth = useAuthStore();
    auth.openSignIn();

    await auth.signIn('test-user', 'test-password');

    expect(auth.isSignedIn).toBe(true);
    expect(auth.token).toBe('test-token');
    expect(auth.username).toBe('test-user');
    expect(auth.signInOpen).toBe(false);
    expect(auth.message).toBe('Signed in as test-user');
    expect(stored()).toEqual({ token: 'test-token', username: 'test-user', expiresAt: LATER });
    expect(JSON.stringify(stored())).not.toContain('test-password');
  });

  it('rethrows a failed sign-in and stays signed out', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Invalid username or password' } }, 401),
    );
    const auth = useAuthStore();

    await expect(auth.signIn('test-user', 'wrong')).rejects.toBeInstanceOf(ApiError);

    expect(auth.isSignedIn).toBe(false);
    expect(stored()).toBeNull();
  });

  it('signs out, clearing the store and sessionStorage', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ token: 'test-token', expiresAt: LATER }));
    const auth = useAuthStore();
    await auth.signIn('test-user', 'test-password');

    auth.signOut();

    expect(auth.isSignedIn).toBe(false);
    expect(auth.token).toBeNull();
    expect(stored()).toBeNull();
    expect(auth.message).toBe(SIGNED_OUT_MESSAGE);
  });

  it('announces an expired session when signed out after a 401', () => {
    const auth = useAuthStore();

    auth.signOut('expired');

    expect(auth.message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(SESSION_EXPIRED_MESSAGE).toBe('Your session has expired. Please sign in again.');
  });

  it('restores a stored session that has not expired', () => {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ token: 'test-token', username: 'test-user', expiresAt: LATER }),
    );

    const auth = useAuthStore();

    expect(auth.isSignedIn).toBe(true);
    expect(auth.username).toBe('test-user');
  });

  it.each([
    ['expired', JSON.stringify({ token: 't', username: 'u', expiresAt: '2026-12-04T09:59:59.000Z' })],
    ['expiring now', JSON.stringify({ token: 't', username: 'u', expiresAt: NOW.toISOString() })],
    ['a bad date', JSON.stringify({ token: 't', username: 'u', expiresAt: 'soon' })],
    ['the wrong shape', JSON.stringify({ token: 't' })],
    ['not JSON', '{oops'],
  ])('drops a stored session with %s', (_label, raw) => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, raw);

    const auth = useAuthStore();

    expect(auth.isSignedIn).toBe(false);
    if (raw !== '{oops') {
      expect(stored()).toBeNull();
    }
  });

  it('still works in memory when sessionStorage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    fetchMock.mockResolvedValue(jsonResponse({ token: 'test-token', expiresAt: LATER }));
    const auth = useAuthStore();

    await auth.signIn('test-user', 'test-password');
    expect(auth.isSignedIn).toBe(true);

    auth.signOut();
    expect(auth.isSignedIn).toBe(false);
  });

  it('opens and closes the sign-in form', () => {
    const auth = useAuthStore();

    auth.openSignIn();
    expect(auth.signInOpen).toBe(true);
    auth.closeSignIn();
    expect(auth.signInOpen).toBe(false);
  });
});
