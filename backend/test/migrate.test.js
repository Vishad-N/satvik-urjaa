import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { migrate } from '../src/migrate.js';
import { freshDatabase } from './helpers.js';

const pool = await freshDatabase();
after(() => pool.end());

test('migrations apply once, even when two runners start together', async () => {
  const [a, b] = await Promise.all([migrate(pool), migrate(pool)]);
  assert.deepEqual([...a, ...b], ['001_catalog.sql']);
  assert.deepEqual(await migrate(pool), []);
  const { rows } = await pool.query('SELECT name FROM schema_migrations');
  assert.deepEqual(rows, [{ name: '001_catalog.sql' }]);
});
