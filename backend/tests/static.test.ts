import path from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';

const STATIC_DIR = path.join(__dirname, 'fixtures', 'static');

let db: Db;

beforeEach(() => {
  db = openDatabase(IN_MEMORY);
  migrate(db);
});

afterEach(() => {
  db.close();
});

describe('with staticDir set', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp(db, { staticDir: STATIC_DIR });
  });

  it.each(['/', '/index.html'])('serves index.html at %s', async (url) => {
    const res = await request(app).get(url);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/html/);
    expect(res.text).toContain('static-fixture-index');
  });

  it('still serves the API', async () => {
    const res = await request(app).get('/api/orders');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], meta: { total: 0, limit: 20, offset: 0 } });
  });

  it('still answers the health check', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it.each(['/api/nope', '/api/index.html', '/api'])(
    'returns the JSON 404 for unknown API path %s',
    async (url) => {
      const res = await request(app).get(url);

      expect(res.status).toBe(404);
      expect(res.headers['content-type']).toMatch(/^application\/json/);
      expect(res.body).toEqual({ error: { message: 'Route not found' } });
    },
  );

  it('checks /api before static files, so a file under static/api is never served', async () => {
    const res = await request(app).get('/api/shadowed.txt');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Route not found' } });
    expect(res.text).not.toContain('static-file-under-api');
  });

  it('does not fall back to index.html for unknown non-API paths', async () => {
    const res = await request(app).get('/no-such-page');

    expect(res.status).toBe(404);
    expect(res.text).not.toContain('static-fixture-index');
  });
});

describe('without staticDir', () => {
  it('does not serve index.html', async () => {
    const res = await request(createApp(db)).get('/');

    expect(res.status).toBe(404);
    expect(res.text).not.toContain('static-fixture-index');
  });
});
