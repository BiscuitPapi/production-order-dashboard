import { createApp } from './app.js';
import { migrate, openDatabase } from './db/database.js';

const port = Number(process.env.PORT ?? 3000);

const db = openDatabase();
migrate(db);

createApp(db).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
