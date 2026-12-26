import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, test } from 'node:test';
import { migrate } from '../src/migrate.js';
import { freshDatabase } from './helpers.js';

const ALL = ['001_catalog.sql', '002_orders.sql'];
const pools = [await freshDatabase(), await freshDatabase()];
after(() => Promise.all(pools.map((pool) => pool.end())));

test('migrations apply once, even when two runners start together', async () => {
  const [pool] = pools;
  const [a, b] = await Promise.all([migrate(pool), migrate(pool)]);
  assert.deepEqual([...a, ...b], ALL);
  assert.deepEqual(await migrate(pool), []);
  const { rows } = await pool.query('SELECT name FROM schema_migrations ORDER BY name');
  assert.deepEqual(rows.map((r) => r.name), ALL);
});

test('002 applies on a phase 1 database and keeps its data', async () => {
  const [, pool] = pools;
  await pool.query(await fs.readFile(path.join(import.meta.dirname, '..', 'migrations', ALL[0]), 'utf8'));
  await pool.query(`CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [ALL[0]]);
  await pool.query(`INSERT INTO products (id, name, category, price_paise, mrp_paise, position) VALUES ('p', 'P', 'c', 100, 100, 0)`);
  assert.deepEqual(await migrate(pool), [ALL[1]]);
  const { rows } = await pool.query('SELECT (SELECT count(*)::int FROM products) AS products, (SELECT count(*)::int FROM orders) AS orders');
  assert.deepEqual(rows, [{ products: 1, orders: 0 }]);
});
