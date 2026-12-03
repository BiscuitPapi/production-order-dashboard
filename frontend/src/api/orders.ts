import type { Order, OrderPage, OrderSort, OrderStatus } from '../types/order';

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

/** One entry of a 400 response's details, e.g. { path: 'quantity', message: '…' }. */
export interface FieldProblem {
  path: string;
  message: string;
}

/** True if ApiError details are the API's list of field problems. */
export function isFieldProblems(details: unknown): details is FieldProblem[] {
  return (
    Array.isArray(details) &&
    details.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        'path' in item &&
        typeof item.path === 'string' &&
        'message' in item &&
        typeof item.message === 'string',
    )
  );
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

/** Statuses a proxy or gateway sends when it cannot reach our server. */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/**
 * Calls the API and returns the parsed JSON body. Every failure becomes an ApiError
 * with a message that is safe to show to the user. Shared by every API module.
 */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    // Gateway statuses mean a proxy could not reach us (the Vite dev proxy sends an
    // empty 502). A 500 that isn't JSON didn't come from our API either, because its
    // errors are always JSON. Both get the connection message.
    if (GATEWAY_STATUSES.has(response.status) || response.status === 500) {
      throw new ApiError(response.status, NETWORK_ERROR_MESSAGE);
    }
    throw new ApiError(
      response.status,
      `The server sent an unexpected response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    // Our API's own error shape always wins, so a JSON 500 keeps its message.
    if (isErrorBody(body)) {
      throw new ApiError(response.status, body.error.message, body.error.details);
    }
    if (GATEWAY_STATUSES.has(response.status)) {
      throw new ApiError(response.status, NETWORK_ERROR_MESSAGE);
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
  /** Left out, the server sorts by due date. */
  sort?: OrderSort;
}

/** GET /api/orders. Sorted by due date (then id), or by priority with sort: 'priority'. */
export function listOrders({ limit, offset, status, sort }: ListOrdersParams): Promise<OrderPage> {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (status !== undefined) {
    query.set('status', status);
  }
  if (sort !== undefined) {
    query.set('sort', sort);
  }
  return request<OrderPage>(`/api/orders?${query.toString()}`);
}

/** JSON headers for a write, with the bearer token when there is one. */
function writeHeaders(token: string | null): Record<string, string> {
  return token === null
    ? { 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export interface NewOrderInput {
  productName: string;
  quantity: number;
  /** YYYY-MM-DD. */
  dueDate: string;
}

/**
 * POST /api/orders. Needs a token: a 401 ApiError means it is missing, invalid or
 * expired. A 400 ApiError carries field problems in `details`.
 */
export function createOrder(input: NewOrderInput, token: string | null): Promise<Order> {
  return request<Order>('/api/orders', {
    method: 'POST',
    headers: writeHeaders(token),
    body: JSON.stringify(input),
  });
}

/**
 * PATCH /api/orders/:id. Needs a token (401 otherwise). A 409 ApiError means the
 * transition is not allowed.
 */
export function updateOrderStatus(
  id: number,
  status: OrderStatus,
  token: string | null,
): Promise<Order> {
  return request<Order>(`/api/orders/${id}`, {
    method: 'PATCH',
    headers: writeHeaders(token),
    body: JSON.stringify({ status }),
  });
}
