import { request } from './orders';

export interface LoginResponse {
  token: string;
  /** ISO 8601 time the token stops being accepted. */
  expiresAt: string;
}

/** POST /api/auth/login. Wrong credentials are a 401 ApiError with a generic message. */
export function login(username: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}
