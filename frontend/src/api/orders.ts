import type { OrderPage, OrderStatus } from '../types/order';

export const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again.";

/** Any failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface ErrorBody {
  error: { message: string; details?: unknown };
}

function isErrorBody(body: unknown): body is ErrorBody {
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return false;
  }
  const { error } = body;
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

/**
 * Calls the API and returns the parsed JSON body. Every failure becomes an ApiError
 * with a message that is safe to show to the user.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      response.status,
      `The server sent an unexpected response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    if (isErrorBody(body)) {
      throw new ApiError(response.status, body.error.message, body.error.details);
    }
    throw new ApiError(response.status, `Request failed (HTTP ${response.status}).`);
  }

  // The API's response shapes are documented in docs/api.md; there is no runtime
  // schema on the frontend, so this is the one place the type is asserted.
  return body as T;
}

export interface ListOrdersParams {
  limit: number;
  offset: number;
  status?: OrderStatus;
}

/** GET /api/orders. Orders come back by due date, then id. */
export function listOrders({ limit, offset, status }: ListOrdersParams): Promise<OrderPage> {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (status !== undefined) {
    query.set('status', status);
  }
  return request<OrderPage>(`/api/orders?${query.toString()}`);
}
