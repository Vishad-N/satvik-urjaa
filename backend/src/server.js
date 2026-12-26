import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
const app = await buildApp({ pool });

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  app.log.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref(); // never hang a restart
  try {
    await app.close();
    await pool.end();
  } catch (err) {
    app.log.error(err, 'shutdown failed');
    process.exitCode = 1;
  }
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

try {
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  app.log.error(err);
  await pool.end();
  process.exitCode = 1;
}
