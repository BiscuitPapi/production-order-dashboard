import path from 'node:path';
import { ConfigError, DEFAULT_PORT, readConfig } from '../src/config.js';

const FIXTURES = path.join(__dirname, 'fixtures');

describe('readConfig', () => {
  it('uses defaults when nothing is set', () => {
    expect(readConfig({}, FIXTURES)).toEqual({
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
    ).toEqual({
      port: 10000,
      databasePath: '/tmp/x.db',
      staticDir: path.join(FIXTURES, 'static'),
      seedOnBoot: true,
    });
  });

  it('treats empty strings as unset', () => {
    expect(readConfig({ PORT: '', DATABASE_PATH: '', STATIC_DIR: '' }, FIXTURES)).toEqual({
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
