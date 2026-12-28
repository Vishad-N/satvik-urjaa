import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, test } from 'node:test';
import { migrate } from '../src/migrate.js';
import { freshDatabase } from './helpers.js';

const ALL = ['001_catalog.sql', '002_orders.sql', '003_admin.sql', '004_photo_leads.sql', '005_reviews_tracking.sql', '006_settings.sql'];
const pools = [await freshDatabase(), await freshDatabase(), await freshDatabase(), await freshDatabase()];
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
  assert.deepEqual(await migrate(pool), ALL.slice(1));
  const { rows } = await pool.query('SELECT (SELECT count(*)::int FROM products) AS products, (SELECT count(*)::int FROM orders) AS orders');
  assert.deepEqual(rows, [{ products: 1, orders: 0 }]);
});

test('005 gives every existing order its own tracking token', async () => {
  const pool = pools[3];
  await pool.query('CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  for (const name of ALL.slice(0, 4)) {
    await pool.query(await fs.readFile(path.join(import.meta.dirname, '..', 'migrations', name), 'utf8'));
    await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
  }
  await pool.query(`INSERT INTO orders (receipt, amount_paise, customer_name, phone, email, address, city, state, pincode, gotra)
    SELECT 'R' || n, 100, 'N', '1', '', 'A', 'C', 'S', '1', '' FROM generate_series(1, 3) n`);
  assert.deepEqual(await migrate(pool), ALL.slice(4));
  const { rows: [tokens] } = await pool.query('SELECT count(DISTINCT track_token)::int AS n FROM orders');
  assert.equal(tokens.n, 3);
});

test('003 and 004 apply on existing data and start the draft from the newest published edits', async () => {
  const [, , pool] = pools;
  await pool.query('CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  for (const name of ALL.slice(0, 2)) {
    await pool.query(await fs.readFile(path.join(import.meta.dirname, '..', 'migrations', name), 'utf8'));
    await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
  }
  await pool.query(`INSERT INTO media_items (id, type, title, position) VALUES ('m', 'reel', 'M', 0)`);
  await pool.query(`INSERT INTO leads (type, email) VALUES ('newsletter', 'a@example.com')`);
  await pool.query('INSERT INTO site_content (version, store) VALUES (1, $1), (2, $2)', [
    { satvikurja_content: '{"old":1}' },
    { satvikurja_content: '{"new":1}', satvikurja_admin_menus: '[]', satvikurja_admin_products: '[]' },
  ]);
  assert.deepEqual(await migrate(pool), ALL.slice(2));
  const { rows: [draft] } = await pool.query('SELECT store, revision FROM content_draft');
  assert.deepEqual(draft, { store: { satvikurja_content: '{"new":1}', satvikurja_admin_menus: '[]' }, revision: 0 });
  const { rows: [kept] } = await pool.query(
    'SELECT (SELECT count(*)::int FROM media_items WHERE updated_at IS NOT NULL) AS media, (SELECT count(*)::int FROM leads WHERE product IS NULL) AS leads',
  );
  assert.deepEqual(kept, { media: 1, leads: 1 });
});
