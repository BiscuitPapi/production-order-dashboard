import type { Express } from 'express';
import { SignJWT } from 'jose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { IN_MEMORY, migrate, openDatabase, type Db } from '../src/db/database.js';
import type { Order, OrderStatus } from '../src/domain/order.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { createOrderRepository } from '../src/repositories/order.repository.js';
import { TEST_AUTH, TEST_SECRET, TEST_USERNAME, bearer } from './helpers/auth.js';

const NOW = new Date('2026-06-15T10:00:00.000Z');
const TODAY = '2026-06-15';
const now = () => NOW;

const validBody = { productName: 'Steel bracket', quantity: 50, dueDate: '2026-07-01' };

let db: Db;
let app: Express;
/** Authorization header value for the fake test user, valid at NOW. */
let auth: string;

beforeEach(async () => {
  db = openDatabase(IN_MEMORY);
  migrate(db);
  app = createApp(db, { now, auth: TEST_AUTH });
  auth = await bearer(app);
});

afterEach(() => {
  jest.restoreAllMocks();
  if (db.open) {
    db.close();
  }
});

/** Due 2026-07-01 (16 days), quantity 1: 70 * 14/30 + 30 * 1/500 = 32.73. */
const LOW_33 = { score: 33, level: 'Low' };

/** Inserts straight through the repository, so tests can set any status or past date. */
function insert(dueDate: string, status: OrderStatus = 'Pending', productName = 'Part'): Order {
  return createOrderRepository(db).create({
    productName,
    quantity: 1,
    status,
    dueDate,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  });
}

function detailPaths(body: { error: { details?: { path: string }[] } }): string[] {
  return (body.error.details ?? []).map((d) => d.path);
}

describe('POST /api/orders', () => {
  it('creates a Pending order and returns 201', async () => {
    const res = await request(app)
      .post('/api/orders').set('Authorization', auth)
      .send({ ...validBody, productName: '  Steel bracket  ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      productName: 'Steel bracket',
      quantity: 50,
      status: 'Pending',
      dueDate: '2026-07-01',
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
      // 16 days out: 70 * 14/30 + 30 * 50/500 = 35.67
      priority: { score: 36, level: 'Low' },
    });

    const fetched = await request(app).get(`/api/orders/${res.body.id}`);
    expect(fetched.body).toEqual(res.body);
  });

  it('accepts a due date of today (UTC)', async () => {
    const res = await request(app)
      .post('/api/orders').set('Authorization', auth)
      .send({ ...validBody, dueDate: TODAY });

    expect(res.status).toBe(201);
  });

  it.each([
    ['empty productName', { productName: '' }, 'productName'],
    ['whitespace productName', { productName: '   ' }, 'productName'],
    ['productName over 100 chars', { productName: 'x'.repeat(101) }, 'productName'],
    ['quantity 0', { quantity: 0 }, 'quantity'],
    ['negative quantity', { quantity: -3 }, 'quantity'],
    ['decimal quantity', { quantity: 1.5 }, 'quantity'],
    ['string quantity', { quantity: '5' }, 'quantity'],
    ['invalid date format', { dueDate: '01/07/2026' }, 'dueDate'],
    ['impossible date 2026-02-30', { dueDate: '2026-02-30' }, 'dueDate'],
    ['past date', { dueDate: '2026-06-14' }, 'dueDate'],
    ['unknown field', { priority: 'high' }, 'priority'],
  ])('returns 400 for %s', async (_case, override, path) => {
    const res = await request(app)
      .post('/api/orders').set('Authorization', auth)
      .send({ ...validBody, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(detailPaths(res.body)).toEqual([path]);
  });

  it('returns 400 listing every missing field', async () => {
    const res = await request(app).post('/api/orders').set('Authorization', auth).send({});

    expect(res.status).toBe(400);
    expect(detailPaths(res.body).sort()).toEqual(['dueDate', 'productName', 'quantity']);
  });

  it('does not store an order when validation fails', async () => {
    await request(app)
      .post('/api/orders').set('Authorization', auth)
      .send({ ...validBody, quantity: 0 });

    const list = await request(app).get('/api/orders');
    expect(list.body.meta.total).toBe(0);
  });
});

describe('GET /api/orders', () => {
  it('returns an empty page with default meta', async () => {
    const res = await request(app).get('/api/orders');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], meta: { total: 0, limit: 20, offset: 0 } });
  });

  it('lists by due date ascending, then id ascending', async () => {
    const late = insert('2026-09-01');
    const earlyA = insert('2026-06-20');
    const earlyB = insert('2026-06-20');
    const overdue = insert('2026-05-01');

    const res = await request(app).get('/api/orders');

    expect(res.body.data.map((o: Order) => o.id)).toEqual([
      overdue.id,
      earlyA.id,
      earlyB.id,
      late.id,
    ]);
  });

  it('paginates with limit and offset and reports the total', async () => {
    const orders = ['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04', '2026-07-05'].map(
      (date) => insert(date),
    );

    const res = await request(app).get('/api/orders?limit=2&offset=2');

    expect(res.status).toBe(200);
    expect(res.body.data.map((o: Order) => o.id)).toEqual([orders[2]?.id, orders[3]?.id]);
    expect(res.body.meta).toEqual({ total: 5, limit: 2, offset: 2 });
  });

  it('returns an empty page when offset is past the end', async () => {
    insert('2026-07-01');

    const res = await request(app).get('/api/orders?offset=10');

    expect(res.body).toEqual({ data: [], meta: { total: 1, limit: 20, offset: 10 } });
  });

  it('accepts the maximum limit of 100', async () => {
    const res = await request(app).get('/api/orders?limit=100');

    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBe(100);
  });

  it('filters by status and counts only matching orders', async () => {
    insert('2026-07-01', 'Pending');
    const inProgress = insert('2026-07-02', 'In Progress');
    insert('2026-07-03', 'Completed');

    const res = await request(app).get('/api/orders?status=In%20Progress');

    expect(res.status).toBe(200);
    // Due 2026-07-02 (17 days): 70 * 13/30 + 30 * 1/500 = 30.39
    expect(res.body.data).toEqual([{ ...inProgress, priority: { score: 30, level: 'Low' } }]);
    expect(res.body.meta.total).toBe(1);
  });

  it.each([
    ['limit above 100', 'limit=101', 'limit'],
    ['limit 0', 'limit=0', 'limit'],
    ['non-numeric limit', 'limit=abc', 'limit'],
    ['decimal limit', 'limit=2.5', 'limit'],
    ['negative offset', 'offset=-1', 'offset'],
    ['empty offset', 'offset=', 'offset'],
    ['unknown status', 'status=Done', 'status'],
    ['repeated status', 'status=Pending&status=Completed', 'status'],
    ['unknown sort', 'sort=size', 'sort'],
    ['empty sort', 'sort=', 'sort'],
  ])('returns 400 for %s', async (_case, query, path) => {
    const res = await request(app).get(`/api/orders?${query}`);

    expect(res.status).toBe(400);
    expect(detailPaths(res.body)).toEqual([path]);
  });
});

describe('GET /api/orders/:id', () => {
  it('returns the order', async () => {
    const order = insert('2026-07-01', 'In Progress', 'Gear housing');

    const res = await request(app).get(`/api/orders/${order.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...order, priority: LOW_33 });
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/orders/999');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Order 999 not found' } });
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999999999999'])(
    'returns 400 for id %s',
    async (id) => {
      const res = await request(app).get(`/api/orders/${id}`);

      expect(res.status).toBe(400);
      expect(detailPaths(res.body)).toEqual(['id']);
    },
  );
});

describe('PATCH /api/orders/:id', () => {
  it('changes the status and updatedAt', async () => {
    const order = insert('2026-07-01', 'Pending');
    const later = new Date('2026-06-15T12:30:00.000Z');
    const laterApp = createApp(db, { now: () => later, auth: TEST_AUTH });

    const res = await request(laterApp)
      .patch(`/api/orders/${order.id}`)
      .set('Authorization', await bearer(laterApp))
      .send({ status: 'In Progress' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ...order,
      status: 'In Progress',
      updatedAt: later.toISOString(),
      priority: LOW_33,
    });
  });

  it('returns priority null once an order is Completed', async () => {
    const order = insert('2026-07-01', 'In Progress');

    const res = await request(app).patch(`/api/orders/${order.id}`).set('Authorization', auth).send({ status: 'Completed' });

    expect(res.status).toBe(200);
    expect(res.body.priority).toBeNull();
  });

  it('returns 409 naming both statuses for an invalid transition', async () => {
    const order = insert('2026-07-01', 'Completed');

    const res = await request(app).patch(`/api/orders/${order.id}`).set('Authorization', auth).send({ status: 'Pending' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        message: 'Cannot change status from Completed to Pending',
        details: { from: 'Completed', to: 'Pending' },
      },
    });
  });

  it('returns 409 when the status is unchanged', async () => {
    const order = insert('2026-07-01', 'Pending');

    const res = await request(app).patch(`/api/orders/${order.id}`).set('Authorization', auth).send({ status: 'Pending' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Cannot change status from Pending to Pending');
  });

  it('leaves the order unchanged after a rejected transition', async () => {
    const order = insert('2026-07-01', 'Pending');

    await request(app).patch(`/api/orders/${order.id}`).set('Authorization', auth).send({ status: 'Completed' });

    const res = await request(app).get(`/api/orders/${order.id}`);
    expect(res.body).toEqual({ ...order, priority: LOW_33 });
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).patch('/api/orders/999').set('Authorization', auth).send({ status: 'In Progress' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Order 999 not found' } });
  });

  it('returns 400 for an invalid id', async () => {
    const res = await request(app).patch('/api/orders/abc').set('Authorization', auth).send({ status: 'In Progress' });

    expect(res.status).toBe(400);
    expect(detailPaths(res.body)).toEqual(['id']);
  });

  it.each([
    ['unknown status', { status: 'Done' }, ['status']],
    ['missing status', {}, ['status']],
    ['extra field', { status: 'In Progress', quantity: 5 }, ['quantity']],
  ])('returns 400 for %s', async (_case, body, paths) => {
    const order = insert('2026-07-01', 'Pending');

    const res = await request(app).patch(`/api/orders/${order.id}`).set('Authorization', auth).send(body);

    expect(res.status).toBe(400);
    expect(detailPaths(res.body)).toEqual(paths);
  });
});

describe('errors', () => {
  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/orders').set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send('{"productName": "Gear",');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: 'Malformed JSON body' } });
  });

  it('returns 400 when there is no JSON body', async () => {
    const res = await request(app).post('/api/orders').set('Authorization', auth);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
  });

  it.each([
    ['GET', '/api/nope'],
    ['DELETE', '/api/orders/1'],
  ])('returns 404 for an unknown route %s %s', async (method, path) => {
    const res = await request(app)[method === 'GET' ? 'get' : 'delete'](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Route not found' } });
  });

  it('returns a generic 500 without leaking internals, and logs the error', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    db.close();

    const res = await request(app).get('/api/orders');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: 'Internal server error' } });
    expect(res.text).not.toMatch(/database|sqlite|stack|at /i);
    expect(consoleError).toHaveBeenCalledTimes(1);
    // The SQLite error is logged server-side only.
    expect(String(consoleError.mock.calls[0]?.[0])).toMatch(/database connection is not open/);
  });
});

describe('priority on every order', () => {
  it('scores the seed orders on the seed date', async () => {
    seedIfEmpty(db, NOW);

    const res = await request(app).get('/api/orders');

    const byName = Object.fromEntries(
      res.body.data.map((o: { productName: string; priority: unknown }) => [o.productName, o.priority]),
    );
    expect(byName).toEqual({
      'Stainless steel valve body': null,
      'Hydraulic pump housing': { score: 77, level: 'High' },
      'Aluminium gearbox cover': { score: 75, level: 'High' },
      'Conveyor drive shaft': { score: 49, level: 'Medium' },
      'Control panel enclosure': { score: 4, level: 'Low' },
      'Brass pipe fitting': { score: 30, level: 'Low' },
    });
  });
});

describe('GET /api/orders?sort=', () => {
  /** Seed orders by priority on the seed date: 77, 75, 49, 30, 4, then Completed. */
  const BY_PRIORITY = [
    'Hydraulic pump housing',
    'Aluminium gearbox cover',
    'Conveyor drive shaft',
    'Brass pipe fitting',
    'Control panel enclosure',
    'Stainless steel valve body',
  ];
  const BY_DUE = [
    'Stainless steel valve body',
    'Hydraulic pump housing',
    'Aluminium gearbox cover',
    'Conveyor drive shaft',
    'Control panel enclosure',
    'Brass pipe fitting',
  ];
  const names = (body: { data: { productName: string }[] }) => body.data.map((o) => o.productName);

  beforeEach(() => {
    seedIfEmpty(db, NOW);
  });

  it('sorts by due date when sort is missing or due (unchanged)', async () => {
    const missing = await request(app).get('/api/orders');
    const due = await request(app).get('/api/orders?sort=due');

    expect(names(missing.body)).toEqual(BY_DUE);
    expect(due.body).toEqual(missing.body);
  });

  it('sorts by score, highest first, with Completed last', async () => {
    const res = await request(app).get('/api/orders?sort=priority');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(BY_PRIORITY);
    expect(res.body.data.map((o: { priority: { score: number } | null }) => o.priority?.score ?? null)).toEqual(
      [77, 75, 49, 30, 4, null],
    );
    expect(res.body.meta).toEqual({ total: 6, limit: 20, offset: 0 });
  });

  it('sorts before paging, and meta is unchanged', async () => {
    const res = await request(app).get('/api/orders?sort=priority&limit=2&offset=2');

    expect(names(res.body)).toEqual(['Conveyor drive shaft', 'Brass pipe fitting']);
    expect(res.body.meta).toEqual({ total: 6, limit: 2, offset: 2 });
  });

  it('walks every order exactly once across pages', async () => {
    const pages = await Promise.all(
      [0, 2, 4].map((offset) => request(app).get(`/api/orders?sort=priority&limit=2&offset=${offset}`)),
    );

    expect(pages.flatMap((page) => names(page.body))).toEqual(BY_PRIORITY);
  });

  it('combines with the status filter', async () => {
    const res = await request(app).get('/api/orders?sort=priority&status=Pending');

    expect(names(res.body)).toEqual([
      'Aluminium gearbox cover',
      'Brass pipe fitting',
      'Control panel enclosure',
    ]);
    expect(res.body.meta.total).toBe(3);
  });

  it('breaks ties by the earlier due date, then id', async () => {
    // Both overdue with quantity 1: score 70 each.
    const later = insert('2026-06-14', 'Pending', 'Later overdue');
    const earlier = insert('2026-06-01', 'Pending', 'Earlier overdue');
    const sameDay = insert('2026-06-01', 'Pending', 'Same day, higher id');

    const res = await request(app).get('/api/orders?sort=priority&status=Pending');
    const ids = res.body.data.map((o: { id: number }) => o.id);

    expect(ids.indexOf(earlier.id)).toBeLessThan(ids.indexOf(sameDay.id));
    expect(ids.indexOf(sameDay.id)).toBeLessThan(ids.indexOf(later.id));
  });

  it('rejects an unknown sort with the allowed values', async () => {
    const res = await request(app).get('/api/orders?sort=size');

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { path: 'sort', message: 'sort must be one of: due, priority' },
    ]);
  });
});

describe('authentication on writes', () => {
  /** HS256 token for the test user, signed with `secret`, issued at `issuedAt`. */
  function tokenSignedWith(secret: string, issuedAt: Date = NOW): Promise<string> {
    const iat = issuedAt.getTime() / 1000;
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(TEST_USERNAME)
      .setIssuedAt(iat)
      .setExpirationTime(iat + 3600)
      .sign(new TextEncoder().encode(secret));
  }

  function write(kind: 'POST' | 'PATCH', target: Express = app) {
    if (kind === 'POST') {
      return request(target).post('/api/orders').send(validBody);
    }
    const order = insert('2026-07-01', 'Pending');
    return request(target).patch(`/api/orders/${order.id}`).send({ status: 'In Progress' });
  }

  function expect401(res: request.Response, message: string): void {
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
    expect(res.body).toEqual({ error: { message } });
  }

  describe.each(['POST', 'PATCH'] as const)('%s', (kind) => {
    it('returns 401 without a token and changes nothing', async () => {
      const res = await write(kind);

      expect401(res, 'Authentication required');
      const list = await request(app).get('/api/orders');
      expect(list.body.data.map((o: Order) => o.status)).toEqual(
        kind === 'PATCH' ? ['Pending'] : [],
      );
    });

    it.each([
      ['another scheme', 'Basic dGVzdC11c2VyOnRlc3QtcGFzc3dvcmQ='],
      ['Bearer without a token', 'Bearer'],
      ['a malformed token', 'Bearer not-a-jwt'],
    ])('returns 401 for %s', async (_label, header) => {
      const res = await write(kind).set('Authorization', header);

      expect(res.status).toBe(401);
      expect(res.headers['www-authenticate']).toBe('Bearer');
    });

    it('returns 401 for a token with a bad signature', async () => {
      const forged = await tokenSignedWith('another-secret-another-secret-another-1');

      expect401(await write(kind).set('Authorization', `Bearer ${forged}`), 'Invalid or expired token');
    });

    it('returns 401 for an expired token (fixed clock, one hour and one second later)', async () => {
      const token = await tokenSignedWith(TEST_SECRET, NOW);
      const later = new Date(NOW.getTime() + 3601 * 1000);
      const laterApp = createApp(db, { now: () => later, auth: TEST_AUTH });

      expect401(
        await write(kind, laterApp).set('Authorization', `Bearer ${token}`),
        'Invalid or expired token',
      );
    });

    it('accepts the token up to its last second', async () => {
      const token = await tokenSignedWith(TEST_SECRET, NOW);
      const almost = new Date(NOW.getTime() + 3599 * 1000);
      const almostApp = createApp(db, { now: () => almost, auth: TEST_AUTH });

      const res = await write(kind, almostApp).set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(kind === 'POST' ? 201 : 200);
    });

    it('checks the token before validating the body', async () => {
      const res =
        kind === 'POST'
          ? await request(app).post('/api/orders').send({})
          : await request(app).patch('/api/orders/abc').send({ status: 'Nope' });

      expect401(res, 'Authentication required');
    });

    it('rejects every token when no demo user is configured', async () => {
      const noUser = createApp(db, { now, auth: { jwtSecret: TEST_SECRET } });
      const token = await tokenSignedWith(TEST_SECRET);

      expect401(await write(kind, noUser).set('Authorization', `Bearer ${token}`), 'Invalid or expired token');
    });
  });

  it('keeps reads public', async () => {
    const order = insert('2026-07-01');

    expect((await request(app).get('/api/orders')).status).toBe(200);
    expect((await request(app).get(`/api/orders/${order.id}`)).status).toBe(200);
    expect((await request(app).get('/api/health')).status).toBe(200);
  });

  it('logs nothing when it rejects a token', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const forged = await tokenSignedWith('another-secret-another-secret-another-1');

    await write('POST').set('Authorization', `Bearer ${forged}`);
    await write('PATCH');

    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
