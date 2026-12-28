import { buildApp } from './app.js';
import { loadConfig, missingSettings } from './config.js';
import { createPool } from './db.js';
import { createEmailWorker } from './email-worker.js';
import { startSettings } from './settings.js';

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
const app = await buildApp({ pool, config });
// What an owner saved in the admin panel, before anything reads the settings.
await startSettings({ pool, config, log: app.log });
const emailWorker = createEmailWorker({ pool, config, log: app.log });
const missing = missingSettings(config);
if (missing.length) app.log.warn(`not set: ${missing.join(', ')}`);
if (!config.buyerSiteUrl) app.log.warn('SITE_URL and NOTIFY_FROM are not both set: buyers get no emails');

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  app.log.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 15_000).unref(); // never hang a restart
  try {
    await Promise.all([app.close(), emailWorker.stop()]);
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
  emailWorker.start();
} catch (err) {
  app.log.error(err);
  await pool.end();
  process.exitCode = 1;
}
