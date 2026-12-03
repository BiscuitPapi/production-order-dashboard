import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NETWORK_ERROR_MESSAGE } from '../api/orders';
import { ApiError } from '../api/orders';
import { jsonResponse, makeOrder, makeOrders, makePage } from '../test/fixtures';
import { SESSION_EXPIRED_MESSAGE, SESSION_STORAGE_KEY, useAuthStore } from './auth';
import { PAGE_SIZE, useOrdersStore } from './orders';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function requestedUrl(call: number): string {
  return String(fetchMock.mock.calls[call]?.[0]);
}

/** A response the test resolves by hand, to observe the loading state. */
function deferredResponse() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('orders store', () => {
  it('starts idle and empty', () => {
    const store = useOrdersStore();

    expect(store.loadState).toBe('idle');
    expect(store.orders).toEqual([]);
    expect(store.meta).toBeNull();
    expect(PAGE_SIZE).toBe(20);
  });

  it('goes from loading to success and stores orders and meta', async () => {
    const pending = deferredResponse();
    fetchMock.mockReturnValue(pending.promise);
    const store = useOrdersStore();

    const done = store.fetchOrders(1);
    expect(store.loadState).toBe('loading');

    const page = makePage(makeOrders(20), 46);
    pending.resolve(jsonResponse(page));
    await done;

    expect(store.loadState).toBe('success');
    expect(store.orders).toEqual(page.data);
    expect(store.meta).toEqual(page.meta);
    expect(store.errorMessage).toBe('');
    expect(store.rangeStart).toBe(1);
    expect(store.rangeEnd).toBe(20);
    expect(store.totalPages).toBe(3);
  });

  it('goes from loading to error and keeps the friendly message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const store = useOrdersStore();

    const done = store.fetchOrders(1);
    expect(store.loadState).toBe('loading');
    await done;

    expect(store.loadState).toBe('error');
    expect(store.errorMessage).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('uses the API error message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Internal server error' } }, 500),
    );
    const store = useOrdersStore();

    await store.fetchOrders(1);

    expect(store.errorMessage).toBe('Internal server error');
  });

  it.each([
    [1, 0],
    [2, 20],
    [3, 40],
  ])('requests page %i with offset %i', async (page, offset) => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 46, offset)));
    const store = useOrdersStore();

    await store.fetchOrders(page);

    expect(requestedUrl(0)).toBe(`/api/orders?limit=20&offset=${offset}&sort=due`);
  });

  it('knows when there is a previous or next page', async () => {
    const store = useOrdersStore();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await store.fetchOrders(1);
    expect([store.currentPage, store.hasPrevious, store.hasNext]).toEqual([1, false, true]);

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await store.fetchOrders(2);
    expect([store.currentPage, store.hasPrevious, store.hasNext]).toEqual([2, true, true]);

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(6, 41), 46, 40)));
    await store.fetchOrders(3);
    expect([store.currentPage, store.hasPrevious, store.hasNext]).toEqual([3, true, false]);
    expect([store.rangeStart, store.rangeEnd]).toEqual([41, 46]);
  });

  it('has no next page when everything fits on one page', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(6), 6)));
    const store = useOrdersStore();

    await store.fetchOrders(1);

    expect(store.hasPrevious).toBe(false);
    expect(store.hasNext).toBe(false);
  });

  it('retries the page that failed', async () => {
    const store = useOrdersStore();
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await store.fetchOrders(1);

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await store.fetchOrders(2);
    expect(store.loadState).toBe('error');
    expect(store.currentPage).toBe(1);

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await store.fetchOrders();

    expect(requestedUrl(2)).toBe('/api/orders?limit=20&offset=20&sort=due');
    expect(store.currentPage).toBe(2);
  });

  it('ignores a response that arrives after a newer request', async () => {
    const slow = deferredResponse();
    fetchMock
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    const store = useOrdersStore();

    const first = store.fetchOrders(1);
    await store.fetchOrders(2);
    slow.resolve(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await first;

    expect(store.currentPage).toBe(2);
    expect(store.orders[0]?.id).toBe(21);
  });
});

describe('orders store: sort', () => {
  it('sorts by due date by default', () => {
    expect(useOrdersStore().sort).toBe('due');
  });

  it('setSort loads page 1 with the new sort', async () => {
    const store = useOrdersStore();
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await store.fetchOrders(1);
    await store.fetchOrders(2);

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await store.setSort('priority');

    expect(store.sort).toBe('priority');
    expect(requestedUrl(2)).toBe('/api/orders?limit=20&offset=0&sort=priority');
    expect(store.currentPage).toBe(1);
  });

  it('keeps the sort for paging, retries and the refresh after a create', async () => {
    const store = useOrdersStore();
    fetchMock.mockResolvedValue(jsonResponse(makePage(makeOrders(20), 46, 0)));
    await store.setSort('priority');

    await store.fetchOrders(2);
    await store.fetchOrders();
    fetchMock.mockResolvedValueOnce(jsonResponse(makeOrder({ id: 47 }), 201));
    await store.createOrder({ productName: 'Shaft', quantity: 1, dueDate: '2026-12-31' });

    const listUrls = fetchMock.mock.calls
      .map((call) => String(call[0]))
      .filter((url) => url.startsWith('/api/orders?'));
    expect(listUrls).toHaveLength(4);
    expect(listUrls.every((url) => url.endsWith('&sort=priority'))).toBe(true);
  });
});

describe('orders store: createOrder', () => {
  const input = { productName: 'Gear housing', quantity: 12, dueDate: '2026-12-31' };

  it('creates the order, refetches the current page in the background and returns it', async () => {
    const store = useOrdersStore();
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(makeOrders(20, 21), 46, 20)));
    await store.fetchOrders(2);

    const created = makeOrder({ id: 47, ...input });
    const refetch = deferredResponse();
    fetchMock.mockResolvedValueOnce(jsonResponse(created, 201)).mockReturnValueOnce(refetch.promise);

    const done = store.createOrder(input);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(store.loadState).toBe('success');

    refetch.resolve(jsonResponse(makePage(makeOrders(20, 21), 47, 20)));
    const result = await done;

    expect(result).toEqual(created);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(requestedUrl(2)).toBe('/api/orders?limit=20&offset=20&sort=due');
    expect(store.meta?.total).toBe(47);
  });

  it('rethrows the ApiError with its field problems and does not refetch', async () => {
    const details = [{ path: 'quantity', message: 'quantity must be greater than 0' }];
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Validation failed', details } }, 400),
    );
    const store = useOrdersStore();

    const error: unknown = await store.createOrder({ ...input, quantity: 0 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).details).toEqual(details);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('orders store: changeStatus', () => {
  async function storeWithRows() {
    const store = useOrdersStore();
    const rows = [
      makeOrder({ id: 4, status: 'Pending' }),
      makeOrder({ id: 5, status: 'In Progress' }),
    ];
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage(rows, 2)));
    await store.fetchOrders(1);
    return store;
  }

  it('replaces the row in place and sets a success notice', async () => {
    const store = await storeWithRows();
    const updated = makeOrder({ id: 4, status: 'In Progress', updatedAt: '2026-12-02T10:00:00.000Z' });
    fetchMock.mockResolvedValueOnce(jsonResponse(updated));

    await store.changeStatus(4, 'In Progress');

    expect(store.orders.map((o) => [o.id, o.status])).toEqual([
      [4, 'In Progress'],
      [5, 'In Progress'],
    ]);
    expect(store.orders[0]).toEqual(updated);
    expect(store.notice).toEqual({ kind: 'success', text: 'Order 4 is now In Progress' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tracks the saving id while the request is in flight', async () => {
    const store = await storeWithRows();
    const pending = deferredResponse();
    fetchMock.mockReturnValueOnce(pending.promise);

    const done = store.changeStatus(4, 'In Progress');
    expect(store.isSaving(4)).toBe(true);
    expect(store.isSaving(5)).toBe(false);

    pending.resolve(jsonResponse(makeOrder({ id: 4, status: 'In Progress' })));
    await done;

    expect(store.isSaving(4)).toBe(false);
    expect(store.savingIds.size).toBe(0);
  });

  it('on 409 sets an error notice and refetches the current page', async () => {
    const store = await storeWithRows();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { message: 'Cannot change status from Completed to In Progress' } }, 409),
      )
      .mockResolvedValueOnce(
        jsonResponse(makePage([makeOrder({ id: 4, status: 'Completed' }), makeOrder({ id: 5 })], 2)),
      );

    await store.changeStatus(4, 'In Progress');

    expect(store.notice).toEqual({
      kind: 'error',
      text: 'Order 4 was not changed: Cannot change status from Completed to In Progress. The list has been refreshed.',
    });
    expect(requestedUrl(2)).toBe('/api/orders?limit=20&offset=0&sort=due');
    expect(store.orders[0]?.status).toBe('Completed');
    expect(store.loadState).toBe('success');
    expect(store.isSaving(4)).toBe(false);
  });

  it('on other errors sets an error notice and keeps the row unchanged', async () => {
    const store = await storeWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: { message: 'Internal server error' } }, 500));

    await store.changeStatus(4, 'In Progress');

    expect(store.notice).toEqual({
      kind: 'error',
      text: 'Order 4 was not changed: Internal server error',
    });
    expect(store.orders[0]?.status).toBe('Pending');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('clears the notice when the user loads another page', async () => {
    const store = await storeWithRows();
    fetchMock.mockResolvedValueOnce(jsonResponse(makeOrder({ id: 4, status: 'In Progress' })));
    await store.changeStatus(4, 'In Progress');
    expect(store.notice).not.toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse(makePage([], 2, 20)));
    await store.fetchOrders(2);

    expect(store.notice).toBeNull();
  });
});

describe('orders store: authentication', () => {
  const input = { productName: 'Gear housing', quantity: 12, dueDate: '2026-12-31' };

  /** A signed-in session with a fake token, as if restored from sessionStorage. */
  function signedIn() {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ token: 'test-token', username: 'test-user', expiresAt: '2999-01-01T00:00:00.000Z' }),
    );
    setActivePinia(createPinia());
    return { auth: useAuthStore(), store: useOrdersStore() };
  }

  function authHeader(call: number): unknown {
    const headers = fetchMock.mock.calls[call]?.[1]?.headers as Record<string, string> | undefined;
    return headers?.Authorization;
  }

  const unauthorized = () =>
    jsonResponse({ error: { message: 'Invalid or expired token' } }, 401);

  it('sends the token when creating an order and changing status', async () => {
    const { store } = signedIn();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(makeOrder({ id: 47, ...input }), 201))
      .mockResolvedValueOnce(jsonResponse(makePage([makeOrder({ id: 4 })], 1)))
      .mockResolvedValueOnce(jsonResponse(makeOrder({ id: 4, status: 'In Progress' })));

    await store.createOrder(input);
    await store.changeStatus(4, 'In Progress');

    expect(authHeader(0)).toBe('Bearer test-token');
    expect(authHeader(1)).toBeUndefined();
    expect(authHeader(2)).toBe('Bearer test-token');
  });

  it('signs out and announces the expired session when a create gets 401', async () => {
    const { auth, store } = signedIn();
    fetchMock.mockResolvedValueOnce(unauthorized());

    const error: unknown = await store.createOrder(input).catch((e: unknown) => e);

    expect((error as ApiError).status).toBe(401);
    expect(auth.isSignedIn).toBe(false);
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(auth.message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('signs out when a status change gets 401, without an order notice or refetch', async () => {
    const { auth, store } = signedIn();
    fetchMock.mockResolvedValueOnce(jsonResponse(makePage([makeOrder({ id: 4 })], 1)));
    await store.fetchOrders(1);
    fetchMock.mockResolvedValueOnce(unauthorized());

    await store.changeStatus(4, 'In Progress');

    expect(auth.isSignedIn).toBe(false);
    expect(auth.message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(store.notice).toBeNull();
    expect(store.orders[0]?.status).toBe('Pending');
    expect(store.isSaving(4)).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps the session for errors other than 401', async () => {
    const { auth, store } = signedIn();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { message: 'Validation failed', details: [] } }, 400),
    );

    await store.createOrder(input).catch(() => undefined);

    expect(auth.isSignedIn).toBe(true);
  });
});
