import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { AuthenticationError, InvalidTransitionError, NotFoundError } from '../domain/errors.js';

export interface FieldProblem {
  path: string;
  message: string;
}

export interface ErrorBody {
  error: {
    message: string;
    details?: unknown;
  };
}

function sendError(res: Response, status: number, message: string, details?: unknown): void {
  const body: ErrorBody = { error: details === undefined ? { message } : { message, details } };
  res.status(status).json(body);
}

/** One entry per field problem. Unknown keys are listed one per key. */
export function toFieldProblems(error: ZodError): FieldProblem[] {
  return error.issues.flatMap((issue): FieldProblem[] => {
    const prefix = issue.path.map(String).join('.');
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        path: prefix === '' ? key : `${prefix}.${key}`,
        message: 'Unknown field',
      }));
    }
    return [{ path: prefix, message: issue.message }];
  });
}

/** Errors raised by express.json() (body-parser) carry an HTTP status and a type. */
interface BodyParserError {
  type: string;
  status: number;
  expose: boolean;
  message: string;
}

function isBodyParserError(err: unknown): err is BodyParserError {
  return (
    err instanceof Error &&
    typeof (err as Partial<BodyParserError>).type === 'string' &&
    typeof (err as Partial<BodyParserError>).status === 'number'
  );
}

/** 404 for any /api path no router matched. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, 404, 'Route not found');
};

/**
 * Maps errors to { error: { message, details? } }. Express 5 forwards sync throws and
 * rejected promises from handlers here. Unknown errors are logged and hidden.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ZodError) {
    sendError(res, 400, 'Validation failed', toFieldProblems(err));
    return;
  }

  if (isBodyParserError(err) && err.type === 'entity.parse.failed') {
    sendError(res, 400, 'Malformed JSON body');
    return;
  }

  if (isBodyParserError(err) && err.expose && err.status >= 400 && err.status < 500) {
    sendError(res, err.status, err.message);
    return;
  }

  if (err instanceof AuthenticationError) {
    // Required on every 401. Not logged: the message is generic and holds no secrets.
    res.set('WWW-Authenticate', 'Bearer');
    sendError(res, 401, err.message);
    return;
  }

  if (err instanceof NotFoundError) {
    sendError(res, 404, err.message);
    return;
  }

  if (err instanceof InvalidTransitionError) {
    sendError(res, 409, err.message, { from: err.from, to: err.to });
    return;
  }

  console.error(err);
  sendError(res, 500, 'Internal server error');
};
