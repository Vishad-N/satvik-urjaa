import fs from 'node:fs/promises';
import path from 'node:path';
import { loadConfig } from './config.js';
import { createPool, inTransaction, isMain } from './db.js';

const DIR = path.join(import.meta.dirname, '..', 'migrations');
const LOCK_KEY = 727001; // any number, as long as every runner uses the same one

export async function migrate(pool) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((r) => r.name));
    const applied = [];
    for (const name of (await fs.readdir(DIR)).filter((f) => f.endsWith('.sql')).sort()) {
      if (done.has(name)) continue;
      const sql = await fs.readFile(path.join(DIR, name), 'utf8');
      await inTransaction(client, async () => {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      });
      applied.push(name);
    }
    return applied;
  } finally {
    client.release(true); // closing the connection also releases the lock
  }
}

if (isMain(import.meta.filename)) {
  let pool;
  try {
    pool = createPool(loadConfig().databaseUrl);
    const applied = await migrate(pool);
    console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  } catch (err) {
    console.error(`Migration failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
