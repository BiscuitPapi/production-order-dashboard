import type { RequestHandler } from 'express';
import { AuthenticationError } from '../domain/errors.js';
import { INVALID_TOKEN_MESSAGE, type AuthService } from '../services/auth.service.js';

export const AUTH_REQUIRED_MESSAGE = 'Authentication required';

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Lets a request through only with a valid `Authorization: Bearer <token>`.
 * Failures become AuthenticationError, which the error handler turns into a 401
 * with WWW-Authenticate: Bearer. The token itself is never logged.
 */
export function createRequireAuth(service: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const header = req.get('Authorization');
    if (header === undefined || header.trim() === '') {
      throw new AuthenticationError(AUTH_REQUIRED_MESSAGE);
    }
    const token = BEARER.exec(header.trim())?.[1];
    if (token === undefined) {
      throw new AuthenticationError(INVALID_TOKEN_MESSAGE);
    }
    await service.verify(token);
    next();
  };
}
