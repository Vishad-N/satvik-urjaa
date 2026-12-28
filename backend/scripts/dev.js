// Local development: database, API and website in one command.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { buildApp } from '../src/app.js';
import { loadConfig, missingSettings, SERVICE_SETTINGS } from '../src/config.js';
import { createPool } from '../src/db.js';
import { createEmailWorker } from '../src/email-worker.js';
import { importCatalog } from '../src/import-catalog.js';
import { migrate } from '../src/migrate.js';
import { startSettings } from '../src/settings.js';
import { createCluster, DEV } from './embedded-pg.js';

const root = path.join(import.meta.dirname, '..');
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';
const cluster = createCluster(DEV);
let startedPostgres = false;
let pool;
let app;
let emailWorker;

// Payment and email settings may come from .env; the database never does.
function serviceEnv() {
  const file = path.join(root, '.env');
  const fromFile = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  const names = [...Object.values(SERVICE_SETTINGS), 'NOTIFY_FROM', 'SITE_URL'];
  return Object.fromEntries(names.map((name) => [name, process.env[name] || fromFile[name]]));
}

// Encrypts what is saved under Keys & Emails. Made on the first run, never committed.
function settingsKey() {
  const file = path.join(root, '.settings-key');
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8').trim();
}

async function start() {
  startedPostgres = await cluster.start();
  if (!startedPostgres) console.log('PostgreSQL was already running; it will be left running on exit.');
  const databaseUrl = await cluster.ensureDatabase(DEV.database);
  // The dev server is plain HTTP, where a Secure cookie would not be sent back.
  const config = loadConfig({ ...serviceEnv(), DATABASE_URL: databaseUrl, COOKIE_SECURE: 'false', SETTINGS_KEY: settingsKey() });
  pool = createPool(databaseUrl);
  await migrate(pool);
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM products');
  if (rows[0].n === 0) {
    const n = await importCatalog(pool);
    console.log(`Imported ${n.products} products, ${n.reels} reels, ${n.videos} videos.`);
  } else {
    console.log(`Using the existing database (${rows[0].n} products).`);
  }
  app = await buildApp({ pool, config, staticDir: path.join(root, '..', 'vercel-site') });
  await startSettings({ pool, config, log: app.log });
  await app.listen({ port, host });
  const missing = missingSettings(config);
  if (missing.length) console.warn(`Not set: ${missing.join(', ')}`);
  emailWorker = createEmailWorker({ pool, config, log: app.log });
  emailWorker.start();
  console.log(`\nSite: http://${host}:${port}/   (Ctrl+C to stop)\n`);
}

async function stop() {
  await Promise.all([app?.close(), emailWorker?.stop()]);
  await pool?.end();
  if (startedPostgres) await cluster.stop();
}

const started = start();
let stopping;
function shutdown() {
  stopping ??= started
    .catch(() => {})
    .then(stop)
    .then(() => console.log('Stopped.'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; });
  return stopping;
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(signal, shutdown);

started.catch(async (err) => {
  console.error(err.message);
  process.exitCode = 1;
  await shutdown();
});
