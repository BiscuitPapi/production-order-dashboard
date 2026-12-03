import { migrate, openDatabase } from '../db/database.js';
import { seedIfEmpty } from '../db/seed.js';

const db = openDatabase();
try {
  migrate(db);
  const { inserted, existing } = seedIfEmpty(db);
  console.log(
    inserted > 0
      ? `Seeded ${inserted} orders.`
      : `Database already has ${existing} orders; nothing seeded.`,
  );
} finally {
  db.close();
}
