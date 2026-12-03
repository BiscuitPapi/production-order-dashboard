import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NETWORK_ERROR_MESSAGE } from '../api/orders';
import { jsonResponse, makeOrders, makePage } from '../test/fixtures';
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

    expect(requestedUrl(0)).toBe(`/api/orders?limit=20&offset=${offset}`);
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

    expect(requestedUrl(2)).toBe('/api/orders?limit=20&offset=20');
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
