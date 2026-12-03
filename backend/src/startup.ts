import { migrate, openDatabase, type Db } from './db/database.js';
import { seedIfEmpty, type SeedResult } from './db/seed.js';

export interface PrepareOptions {
  databasePath: string;
  seedOnBoot: boolean;
}

export interface PreparedDatabase {
  db: Db;
  /** Undefined when seeding on boot is off. */
  seed?: SeedResult;
}

/** Opens and migrates the database, and seeds it when enabled and empty. */
export function prepareDatabase({ databasePath, seedOnBoot }: PrepareOptions): PreparedDatabase {
  const db = openDatabase(databasePath);
  migrate(db);
  if (!seedOnBoot) {
    return { db };
  }
  return { db, seed: seedIfEmpty(db) };
}

/** One log line describing what seeding did on start. */
export function describeSeed(seed: SeedResult | undefined): string {
  if (seed === undefined) {
    return "Seeding on boot is off (SEED_ON_BOOT is not 'true').";
  }
  return seed.inserted > 0
    ? `Seeded ${seed.inserted} orders.`
    : `Database already has ${seed.existing} orders; nothing seeded.`;
}
