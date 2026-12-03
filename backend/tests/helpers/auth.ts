import type { Express } from 'express';
import request from 'supertest';

/** Obviously fake test values. Real credentials only ever live in Render's environment. */
export const TEST_SECRET = 'test-secret-test-secret-test-secret-0123';
export const TEST_USERNAME = 'test-user';
export const TEST_PASSWORD = 'test-password';

export const TEST_AUTH = {
  jwtSecret: TEST_SECRET,
  credentials: { username: TEST_USERNAME, password: TEST_PASSWORD },
};

/** Logs in through the API and returns the Authorization header value. */
export async function bearer(app: Express): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: TEST_USERNAME, password: TEST_PASSWORD });
  if (res.status !== 200) {
    throw new Error(`Test login failed with HTTP ${res.status}`);
  }
  return `Bearer ${(res.body as { token: string }).token}`;
}
