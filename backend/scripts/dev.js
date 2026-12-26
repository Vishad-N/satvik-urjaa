// Local development: database, API and website in one command.
import path from 'node:path';
import { buildApp } from '../src/app.js';
import { createPool } from '../src/db.js';
import { importCatalog } from '../src/import-catalog.js';
import { migrate } from '../src/migrate.js';
import { createCluster } from './embedded-pg.js';

const root = path.join(import.meta.dirname, '..');
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';
const cluster = createCluster({ dir: path.join(root, '.pgdata'), port: 5544 });
let startedPostgres = false;
let pool;
let app;

async function start() {
  startedPostgres = await cluster.start();
  if (!startedPostgres) console.log('PostgreSQL was already running; it will be left running on exit.');
  pool = createPool(await cluster.ensureDatabase('satvik_urja'));
  await migrate(pool);
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM products');
  if (rows[0].n === 0) {
    const n = await importCatalog(pool);
    console.log(`Imported ${n.products} products, ${n.reels} reels, ${n.videos} videos.`);
  } else {
    console.log(`Using the existing database (${rows[0].n} products).`);
  }
  app = await buildApp({ pool, staticDir: path.join(root, '..', 'vercel-site') });
  await app.listen({ port, host });
  console.log(`\nSite: http://${host}:${port}/   (Ctrl+C to stop)\n`);
}

async function stop() {
  await app?.close();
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
