import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeOrder, makeOrders, makePage } from '../test/fixtures';
import {
  ApiError,
  NETWORK_ERROR_MESSAGE,
  createOrder,
  isFieldProblems,
  listOrders,
  updateOrderStatus,
} from './orders';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

async function catchError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the promise to reject');
}

describe('listOrders', () => {
  it('returns data and meta, using a relative URL with the query', async () => {
    const page = makePage(makeOrders(2), 42, 40);
    fetchMock.mockResolvedValue(jsonResponse(page));

    const result = await listOrders({ limit: 20, offset: 40, status: 'In Progress' });

    expect(result).toEqual(page);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/orders?limit=20&offset=40&status=In+Progress',
    );
  });

  it('leaves out status and sort when not given', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 0)));

    await listOrders({ limit: 20, offset: 0 });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/orders?limit=20&offset=0');
    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Authorization');
  });

  it('sends the sort', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 0)));

    await listOrders({ limit: 20, offset: 20, sort: 'priority' });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/orders?limit=20&offset=20&sort=priority');
  });

  it('returns each order with its priority, null for Completed', async () => {
    const orders = [
      makeOrder({ id: 1, priority: { score: 77, level: 'High' } }),
      makeOrder({ id: 2, status: 'Completed', priority: null }),
    ];
    fetchMock.mockResolvedValue(jsonResponse(makePage(orders, 2)));

    const result = await listOrders({ limit: 20, offset: 0, sort: 'priority' });

    expect(result.data.map((order) => order.priority)).toEqual([
      { score: 77, level: 'High' },
      null,
    ]);
  });

  it('turns the API error shape into an ApiError with status, message and details', async () => {
    const details = [{ path: 'limit', message: 'limit must be at most 100' }];
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Validation failed', details } }, 400),
    );

    const error = await catchError(listOrders({ limit: 101, offset: 0 }));

    expect(error.status).toBe(400);
    expect(error.message).toBe('Validation failed');
    expect(error.details).toEqual(details);
  });

  it('uses a generic message for an error response without the error shape', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ oops: true }, 500));

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(500);
    expect(error.message).toBe('Request failed (HTTP 500).');
    expect(error.details).toBeUndefined();
  });

  it('turns a network failure into an ApiError with status 0 and a friendly message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(0);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('turns another non-JSON response into an ApiError', async () => {
    fetchMock.mockResolvedValue(
      new Response('<!doctype html><title>App</title>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(200);
    expect(error.message).toBe('The server sent an unexpected response (HTTP 200).');
  });
});

describe('gateway and proxy errors', () => {
  const html = (status: number) =>
    new Response('<html><body>Bad Gateway</body></html>', {
      status,
      headers: { 'Content-Type': 'text/html' },
    });
  const empty = (status: number) => new Response(null, { status });

  it.each([
    ['an HTML 502', () => html(502), 502],
    ['an empty 502 (what the Vite dev proxy sends when the backend is down)', () => empty(502), 502],
    ['an empty 503', () => empty(503), 503],
    ['an HTML 504', () => html(504), 504],
    ['a JSON 503 without our error shape', () => jsonResponse({ status: 'unavailable' }, 503), 503],
    ['an HTML 500', () => html(500), 500],
    ['an empty 500', () => empty(500), 500],
  ])('shows the connection message for %s and keeps the status', async (_name, response, status) => {
    fetchMock.mockResolvedValue(response());

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(status);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('keeps our own message for a JSON 500 from the API', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: 'Internal server error' } }, 500));

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(500);
    expect(error.message).toBe('Internal server error');
  });

  it('keeps our own message if a 503 carries our error shape', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: 'Down for maintenance' } }, 503));

    const error = await catchError(createOrder({ productName: 'A', quantity: 1, dueDate: '2026-12-31' }, 'test-token'));

    expect(error.status).toBe(503);
    expect(error.message).toBe('Down for maintenance');
  });
});

function requestInit(call = 0): RequestInit {
  const init = fetchMock.mock.calls[call]?.[1];
  if (init === undefined) {
    throw new Error('fetch was called without options');
  }
  return init;
}

describe('createOrder', () => {
  const input = { productName: 'Gear housing', quantity: 12, dueDate: '2026-12-31' };

  it('POSTs the order as JSON and returns the created order', async () => {
    const created = makeOrder({ id: 47, ...input });
    fetchMock.mockResolvedValue(jsonResponse(created, 201));

    const result = await createOrder(input, 'test-token');

    expect(result).toEqual(created);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/orders');
    const init = requestInit();
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    });
    expect(JSON.parse(String(init.body))).toEqual(input);
  });

  it('sends no Authorization header without a token', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: 'Authentication required' } }, 401));

    const error = await catchError(createOrder(input, null));

    expect(requestInit().headers).not.toHaveProperty('Authorization');
    expect(error.status).toBe(401);
    expect(error.message).toBe('Authentication required');
  });

  it('keeps 400 field problems on the ApiError', async () => {
    const details = [
      { path: 'quantity', message: 'quantity must be greater than 0' },
      { path: 'dueDate', message: 'dueDate must not be before today (UTC)' },
    ];
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Validation failed', details } }, 400),
    );

    const error = await catchError(createOrder({ ...input, quantity: 0 }, 'test-token'));

    expect(error.status).toBe(400);
    expect(error.details).toEqual(details);
    expect(isFieldProblems(error.details)).toBe(true);
  });
});

describe('updateOrderStatus', () => {
  it('PATCHes only the status and returns the updated order', async () => {
    const updated = makeOrder({ id: 4, status: 'In Progress' });
    fetchMock.mockResolvedValue(jsonResponse(updated));

    const result = await updateOrderStatus(4, 'In Progress', 'test-token');

    expect(result).toEqual(updated);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/orders/4');
    expect(requestInit().method).toBe('PATCH');
    expect(requestInit().headers).toMatchObject({ Authorization: 'Bearer test-token' });
    expect(JSON.parse(String(requestInit().body))).toEqual({ status: 'In Progress' });
  });

  it('turns a 409 into an ApiError with the server message and from/to details', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            message: 'Cannot change status from Completed to Pending',
            details: { from: 'Completed', to: 'Pending' },
          },
        },
        409,
      ),
    );

    const error = await catchError(updateOrderStatus(4, 'Pending', 'test-token'));

    expect(error.status).toBe(409);
    expect(error.message).toBe('Cannot change status from Completed to Pending');
    expect(error.details).toEqual({ from: 'Completed', to: 'Pending' });
    expect(isFieldProblems(error.details)).toBe(false);
  });
});

describe('isFieldProblems', () => {
  it.each([
    [[{ path: 'a', message: 'b' }], true],
    [[], true],
    [[{ path: 'a' }], false],
    [{ path: 'a', message: 'b' }, false],
    [undefined, false],
  ])('%j -> %s', (details, expected) => {
    expect(isFieldProblems(details)).toBe(expected);
  });
});
