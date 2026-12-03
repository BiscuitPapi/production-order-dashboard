import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeOrders, makePage } from '../test/fixtures';
import { ApiError, NETWORK_ERROR_MESSAGE, listOrders } from './orders';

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

  it('leaves out status when not given', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePage([], 0)));

    await listOrders({ limit: 20, offset: 0 });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/orders?limit=20&offset=0');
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
    fetchMock.mockResolvedValue(jsonResponse({ oops: true }, 503));

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(503);
    expect(error.message).toBe('Request failed (HTTP 503).');
    expect(error.details).toBeUndefined();
  });

  it('turns a network failure into an ApiError with status 0 and a friendly message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(0);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('turns a non-JSON response into an ApiError', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    const error = await catchError(listOrders({ limit: 20, offset: 0 }));

    expect(error.status).toBe(502);
    expect(error.message).toBe('The server sent an unexpected response (HTTP 502).');
  });
});
