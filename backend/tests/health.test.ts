import request from 'supertest';
import { createApp } from '../src/app.js';
import { IN_MEMORY, migrate, openDatabase } from '../src/db/database.js';

describe('GET /api/health', () => {
  it('returns 200 with status ok', async () => {
    const db = openDatabase(IN_MEMORY);
    migrate(db);

    const res = await request(createApp(db)).get('/api/health');

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ status: 'ok' });
    db.close();
  });
});
