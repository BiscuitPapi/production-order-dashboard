import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';
import { TEST_AUTH, TEST_PASSWORD, TEST_USERNAME } from './helpers/auth.js';

const NOW = new Date('2026-06-15T10:00:00.000Z');

let db: Db;
let app: Express;

beforeEach(() => {
  db = openDatabase(IN_MEMORY);
  migrate(db);
  app = createApp(db, { now: () => NOW, auth: TEST_AUTH });
});

afterEach(() => {
  jest.restoreAllMocks();
  db.close();
});

function login(body: unknown) {
  return request(app).post('/api/auth/login').send(body as object);
}

describe('POST /api/auth/login', () => {
  it('returns 200 with a token and its expiry', async () => {
    const res = await login({ username: TEST_USERNAME, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      token: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/),
      expiresAt: '2026-06-15T11:00:00.000Z',
    });
  });

  it.each([
    ['wrong password', { username: TEST_USERNAME, password: 'wrong-password' }],
    ['wrong username', { username: 'someone-else', password: TEST_PASSWORD }],
  ])('returns 401 with a generic message for a %s', async (_label, body) => {
    const res = await login(body);

    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
    expect(res.body).toEqual({ error: { message: 'Invalid username or password' } });
  });

  it('returns 401 when no demo user is configured', async () => {
    const noUser = createApp(db, { now: () => NOW });

    const res = await request(noUser)
      .post('/api/auth/login')
      .send({ username: TEST_USERNAME, password: TEST_PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { message: 'Invalid username or password' } });
  });

  it('returns 400 with every field problem for an invalid body', async () => {
    const res = await login({ username: '', password: 42, extra: true });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        message: 'Validation failed',
        details: [
          { path: 'username', message: 'username must not be empty' },
          { path: 'password', message: 'password must be a string' },
          { path: 'extra', message: 'Unknown field' },
        ],
      },
    });
  });

  it('returns 400 for a missing body', async () => {
    const res = await request(app).post('/api/auth/login');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
  });

  it('never echoes the submitted password and logs nothing on failure', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const tooLong = `secret-${'x'.repeat(300)}`;

    const wrong = await login({ username: TEST_USERNAME, password: 'wrong-password' });
    const invalid = await login({ username: TEST_USERNAME, password: tooLong });

    expect(JSON.stringify(wrong.body)).not.toContain('wrong-password');
    expect(JSON.stringify(invalid.body)).not.toContain(tooLong);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('only accepts POST', async () => {
    const res = await request(app).get('/api/auth/login');

    expect(res.status).toBe(404);
  });
});
