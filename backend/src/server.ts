import { createApp } from './app.js';
import { ConfigError, readConfig, type AppConfig } from './config.js';
import { describeSeed, prepareDatabase } from './startup.js';

function loadConfig(): AppConfig {
  try {
    return readConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(`Configuration error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

const config = loadConfig();
for (const warning of config.warnings) {
  console.warn(`Warning: ${warning}`);
}
const { db, seed } = prepareDatabase(config);
console.log(describeSeed(seed));

const app = createApp(db, {
  auth: config.auth,
  ...(config.staticDir === undefined ? {} : { staticDir: config.staticDir }),
});

app.listen(config.port, () => {
  const serving = config.staticDir === undefined ? 'API only' : `API and ${config.staticDir}`;
  console.log(`Listening on port ${config.port} (${serving})`);
});
