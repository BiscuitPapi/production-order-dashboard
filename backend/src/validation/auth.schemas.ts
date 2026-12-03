import { z } from 'zod';

export const MAX_CREDENTIAL_LENGTH = 200;

function credential(name: string) {
  return z
    .string({ error: `${name} must be a string` })
    .min(1, { error: `${name} must not be empty` })
    .max(MAX_CREDENTIAL_LENGTH, {
      error: `${name} must be at most ${MAX_CREDENTIAL_LENGTH} characters`,
    });
}

/** Body of POST /api/auth/login. Values are never echoed back in error details. */
export const loginBodySchema = z.strictObject({
  username: credential('username'),
  password: credential('password'),
});
