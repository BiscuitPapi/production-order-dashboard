import { IN_MEMORY } from '../src/db/database.js';
import { createOrderRepository } from '../src/repositories/order.repository.js';
import { describeSeed, prepareDatabase } from '../src/startup.js';

describe('prepareDatabase', () => {
  it('migrates and seeds an empty database when seeding is on', () => {
    const { db, seed } = prepareDatabase({ databasePath: IN_MEMORY, seedOnBoot: true });

    expect(seed).toEqual({ inserted: 6, existing: 0 });
    expect(createOrderRepository(db).count()).toBe(6);
    db.close();
  });

  it('migrates but does not seed when seeding is off', () => {
    const { db, seed } = prepareDatabase({ databasePath: IN_MEMORY, seedOnBoot: false });

    expect(seed).toBeUndefined();
    expect(createOrderRepository(db).count()).toBe(0);
    db.close();
  });
});

describe('describeSeed', () => {
  it.each([
    [{ inserted: 6, existing: 0 }, 'Seeded 6 orders.'],
    [{ inserted: 0, existing: 9 }, 'Database already has 9 orders; nothing seeded.'],
    [undefined, "Seeding on boot is off (SEED_ON_BOOT is not 'true')."],
  ])('%j -> %s', (seed, message) => {
    expect(describeSeed(seed)).toBe(message);
  });
});
