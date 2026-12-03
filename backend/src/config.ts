import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DATABASE_PATH } from './db/database.js';

export const DEFAULT_PORT = 3000;

/** Used only outside production when JWT_SECRET is unset. The name says what it is. */
export const DEV_JWT_SECRET = 'DEV_ONLY_INSECURE_JWT_SECRET_do_not_use_in_production';
export const MIN_JWT_SECRET_LENGTH = 32;

export interface Credentials {
  username: string;
  password: string;
}

export interface AuthConfig {
  jwtSecret: string;
  /** True when JWT_SECRET was unset and the dev-only secret is in use. */
  usingDevSecret: boolean;
  /** The single demo user. Undefined when AUTH_USERNAME or AUTH_PASSWORD is unset. */
  credentials?: Credentials;
}

export interface AppConfig {
  port: number;
  databasePath: string;
  /** Absolute path of the built frontend to serve, if any. */
  staticDir?: string;
  /** Seed sample orders on start when the database is empty. */
  seedOnBoot: boolean;
  auth: AuthConfig;
  /** One line each, printed at startup. Never contains a secret or password. */
  warnings: string[];
}

/** A configuration problem the server cannot start with. The message is shown as-is. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

type Env = Readonly<Record<string, string | undefined>>;

function readPort(value: string | undefined): number {
  if (value === undefined || value === '') {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!/^\d+$/.test(value) || port > 65535) {
    throw new ConfigError(`PORT must be a whole number from 0 to 65535 (got "${value}").`);
  }
  return port;
}

function readStaticDir(value: string | undefined, cwd: string): string | undefined {
  if (value === undefined || value === '') {
    return undefined;
  }
  const dir = path.resolve(cwd, value);
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    throw new ConfigError(
      `STATIC_DIR "${dir}" has no index.html. Build the frontend first (cd frontend && npm run build).`,
    );
  }
  return dir;
}

function isSet(value: string | undefined): value is string {
  return value !== undefined && value !== '';
}

function readAuth(env: Env, warnings: string[]): AuthConfig {
  const secret = env.JWT_SECRET;
  let auth: AuthConfig;
  if (isSet(secret)) {
    if (secret.length < MIN_JWT_SECRET_LENGTH) {
      throw new ConfigError(
        `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters. Generate one with: openssl rand -base64 32`,
      );
    }
    auth = { jwtSecret: secret, usingDevSecret: false };
  } else if (env.NODE_ENV === 'production') {
    throw new ConfigError(
      'JWT_SECRET must be set when NODE_ENV=production. Generate one with: openssl rand -base64 32',
    );
  } else {
    warnings.push(
      'JWT_SECRET is not set; using an insecure development-only secret. Set JWT_SECRET before deploying.',
    );
    auth = { jwtSecret: DEV_JWT_SECRET, usingDevSecret: true };
  }

  const { AUTH_USERNAME: username, AUTH_PASSWORD: password } = env;
  if (isSet(username) && isSet(password)) {
    return { ...auth, credentials: { username, password } };
  }
  warnings.push(
    'AUTH_USERNAME or AUTH_PASSWORD is not set; sign-in always fails, so creating orders and changing status are disabled.',
  );
  return auth;
}

/**
 * Reads server settings from environment variables:
 * PORT (default 3000), DATABASE_PATH (default ./data/orders.db), STATIC_DIR
 * (optional, resolved against cwd, must contain index.html) and SEED_ON_BOOT
 * (only the exact string 'true' turns it on), plus the auth settings JWT_SECRET,
 * AUTH_USERNAME and AUTH_PASSWORD (see CLAUDE.md, "Authentication"). Throws
 * ConfigError on bad values.
 */
export function readConfig(env: Env, cwd: string = process.cwd()): AppConfig {
  const staticDir = readStaticDir(env.STATIC_DIR, cwd);
  const warnings: string[] = [];
  const auth = readAuth(env, warnings);
  return {
    port: readPort(env.PORT),
    databasePath:
      env.DATABASE_PATH === undefined || env.DATABASE_PATH === ''
        ? DEFAULT_DATABASE_PATH
        : env.DATABASE_PATH,
    ...(staticDir === undefined ? {} : { staticDir }),
    seedOnBoot: env.SEED_ON_BOOT === 'true',
    auth,
    warnings,
  };
}
