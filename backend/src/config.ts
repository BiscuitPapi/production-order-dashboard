import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DATABASE_PATH } from './db/database.js';

export const DEFAULT_PORT = 3000;

export interface AppConfig {
  port: number;
  databasePath: string;
  /** Absolute path of the built frontend to serve, if any. */
  staticDir?: string;
  /** Seed sample orders on start when the database is empty. */
  seedOnBoot: boolean;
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

/**
 * Reads server settings from environment variables:
 * PORT (default 3000), DATABASE_PATH (default ./data/orders.db), STATIC_DIR
 * (optional, resolved against cwd, must contain index.html) and SEED_ON_BOOT
 * (only the exact string 'true' turns it on). Throws ConfigError on bad values.
 */
export function readConfig(env: Env, cwd: string = process.cwd()): AppConfig {
  const staticDir = readStaticDir(env.STATIC_DIR, cwd);
  return {
    port: readPort(env.PORT),
    databasePath:
      env.DATABASE_PATH === undefined || env.DATABASE_PATH === ''
        ? DEFAULT_DATABASE_PATH
        : env.DATABASE_PATH,
    ...(staticDir === undefined ? {} : { staticDir }),
    seedOnBoot: env.SEED_ON_BOOT === 'true',
  };
}
