import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse } from '../test/fixtures';
import { login } from './auth';
import { ApiError } from './orders';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('login', () => {
  it('POSTs the credentials as JSON and returns the token and expiry', async () => {
    const body = { token: 'test-token', expiresAt: '2026-12-04T11:00:00.000Z' };
    fetchMock.mockResolvedValue(jsonResponse(body));

    await expect(login('test-user', 'test-password')).resolves.toEqual(body);

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/login');
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(init?.headers).not.toHaveProperty('Authorization');
    expect(JSON.parse(String(init?.body))).toEqual({
      username: 'test-user',
      password: 'test-password',
    });
  });

  it('turns a 401 into an ApiError with the server message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Invalid username or password' } }, 401),
    );

    const error: unknown = await login('test-user', 'wrong').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe('Invalid username or password');
  });
});
