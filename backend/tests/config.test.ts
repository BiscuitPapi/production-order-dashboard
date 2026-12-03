import path from 'node:path';
import {
  ConfigError,
  DEFAULT_PORT,
  DEV_JWT_SECRET,
  readConfig,
} from '../src/config.js';

const FIXTURES = path.join(__dirname, 'fixtures');

describe('readConfig', () => {
  it('uses defaults when nothing is set', () => {
    expect(readConfig({}, FIXTURES)).toMatchObject({
      port: DEFAULT_PORT,
      databasePath: './data/orders.db',
      seedOnBoot: false,
    });
  });

  it('reads every setting', () => {
    expect(
      readConfig(
        { PORT: '10000', DATABASE_PATH: '/tmp/x.db', STATIC_DIR: 'static', SEED_ON_BOOT: 'true' },
        FIXTURES,
      ),
    ).toMatchObject({
      port: 10000,
      databasePath: '/tmp/x.db',
      staticDir: path.join(FIXTURES, 'static'),
      seedOnBoot: true,
    });
  });

  it('treats empty strings as unset', () => {
    expect(readConfig({ PORT: '', DATABASE_PATH: '', STATIC_DIR: '' }, FIXTURES)).toMatchObject({
      port: DEFAULT_PORT,
      databasePath: './data/orders.db',
      seedOnBoot: false,
    });
  });

  it.each([
    ['true', true],
    ['TRUE', false],
    ['True', false],
    ['1', false],
    ['yes', false],
    ['false', false],
    ['', false],
    [' true', false],
  ])('SEED_ON_BOOT=%j -> %s', (value, expected) => {
    expect(readConfig({ SEED_ON_BOOT: value }, FIXTURES).seedOnBoot).toBe(expected);
  });

  it.each(['0', '3000', '65535'])('accepts PORT=%s', (value) => {
    expect(readConfig({ PORT: value }, FIXTURES).port).toBe(Number(value));
  });

  it.each(['abc', '-1', '3000.5', '65536', ' 3000'])('rejects PORT=%j', (value) => {
    expect(() => readConfig({ PORT: value }, FIXTURES)).toThrow(
      new ConfigError(`PORT must be a whole number from 0 to 65535 (got "${value}").`),
    );
  });

  it('resolves STATIC_DIR against the working directory', () => {
    const config = readConfig({ STATIC_DIR: './static' }, FIXTURES);

    expect(config.staticDir).toBe(path.join(FIXTURES, 'static'));
  });

  it('fails fast with a clear message when STATIC_DIR has no index.html', () => {
    const dir = path.join(FIXTURES, 'empty-static');

    expect(() => readConfig({ STATIC_DIR: 'empty-static' }, FIXTURES)).toThrow(ConfigError);
    expect(() => readConfig({ STATIC_DIR: 'empty-static' }, FIXTURES)).toThrow(
      `STATIC_DIR "${dir}" has no index.html. Build the frontend first (cd frontend && npm run build).`,
    );
  });

  it('fails fast when STATIC_DIR does not exist', () => {
    expect(() => readConfig({ STATIC_DIR: 'missing' }, FIXTURES)).toThrow(/has no index\.html/);
  });
});

describe('readConfig: auth', () => {
  // Obviously fake values; never real credentials.
  const SECRET = 'test-secret-test-secret-test-secret-0123';
  const USER = { AUTH_USERNAME: 'test-user', AUTH_PASSWORD: 'test-password' };

  it('reads JWT_SECRET and the demo user', () => {
    const config = readConfig({ JWT_SECRET: SECRET, ...USER }, FIXTURES);

    expect(config.auth).toEqual({
      jwtSecret: SECRET,
      usingDevSecret: false,
      credentials: { username: 'test-user', password: 'test-password' },
    });
    expect(config.warnings).toEqual([]);
  });

  it('fails fast in production without JWT_SECRET', () => {
    expect(() => readConfig({ NODE_ENV: 'production', ...USER }, FIXTURES)).toThrow(
      new ConfigError(
        'JWT_SECRET must be set when NODE_ENV=production. Generate one with: openssl rand -base64 32',
      ),
    );
    expect(() =>
      readConfig({ NODE_ENV: 'production', JWT_SECRET: '', ...USER }, FIXTURES),
    ).toThrow(ConfigError);
  });

  it.each([
    ['production', 'production'],
    ['development', 'development'],
    ['unset', undefined],
  ])('rejects a JWT_SECRET under 32 characters (NODE_ENV %s)', (_label, nodeEnv) => {
    const env = { JWT_SECRET: 'x'.repeat(31), ...USER, ...(nodeEnv ? { NODE_ENV: nodeEnv } : {}) };

    expect(() => readConfig(env, FIXTURES)).toThrow(
      new ConfigError(
        'JWT_SECRET must be at least 32 characters. Generate one with: openssl rand -base64 32',
      ),
    );
  });

  it('accepts a 32-character JWT_SECRET in production', () => {
    const secret = 'y'.repeat(32);

    expect(readConfig({ NODE_ENV: 'production', JWT_SECRET: secret, ...USER }, FIXTURES).auth)
      .toMatchObject({ jwtSecret: secret, usingDevSecret: false });
  });

  it('falls back to the dev-only secret outside production, with a warning', () => {
    const config = readConfig({ ...USER }, FIXTURES);

    expect(config.auth).toMatchObject({ jwtSecret: DEV_JWT_SECRET, usingDevSecret: true });
    expect(config.warnings).toEqual([
      'JWT_SECRET is not set; using an insecure development-only secret. Set JWT_SECRET before deploying.',
    ]);
  });

  it.each([
    ['both unset', {}],
    ['username unset', { AUTH_PASSWORD: 'test-password' }],
    ['password unset', { AUTH_USERNAME: 'test-user' }],
    ['password empty', { AUTH_USERNAME: 'test-user', AUTH_PASSWORD: '' }],
  ])('disables sign-in with a warning when the demo user is incomplete (%s)', (_label, env) => {
    const config = readConfig({ JWT_SECRET: SECRET, ...env }, FIXTURES);

    expect(config.auth.credentials).toBeUndefined();
    expect(config.warnings).toEqual([
      'AUTH_USERNAME or AUTH_PASSWORD is not set; sign-in always fails, so creating orders and changing status are disabled.',
    ]);
  });

  it('never puts a secret or password into a warning or error', () => {
    const values = [SECRET, 'test-user', 'test-password', 'short-secret'];
    const outputs: string[] = [
      ...readConfig({ AUTH_PASSWORD: 'test-password' }, FIXTURES).warnings,
      ...readConfig({ JWT_SECRET: SECRET, AUTH_USERNAME: 'test-user' }, FIXTURES).warnings,
    ];
    try {
      readConfig({ JWT_SECRET: 'short-secret', ...USER }, FIXTURES);
    } catch (error) {
      outputs.push(String(error));
    }

    expect(outputs.length).toBeGreaterThan(2);
    for (const output of outputs) {
      for (const value of values) {
        expect(output).not.toContain(value);
      }
    }
  });
});
