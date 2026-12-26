import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { buildApp } from '../src/app.js';
import { importCatalog } from '../src/import-catalog.js';
import { migrate } from '../src/migrate.js';
import { freshDatabase, runScripts, siteFile } from './helpers.js';

const original = runScripts(siteFile('products-data.js'));
let pool;
let app;

before(async () => {
  pool = await freshDatabase();
  await migrate(pool);
  await importCatalog(pool);
  app = await buildApp({ pool, logger: false });
});
after(async () => {
  await app.close();
  await pool.end();
});

const get = (headers) => app.inject({ url: '/api/v1/catalog.js', headers });
const catalog = async () => runScripts((await get()).body).CATALOG;

test('served catalogue equals products-data.js, Hindi included', async () => {
  const res = await get();
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(res.headers['cache-control'], 'public, max-age=60, stale-while-revalidate=600');
  const { products, reels, videos, siteContent } = await catalog();
  assert.equal(products.length, 14);
  assert.equal(reels.length, 6);
  assert.equal(videos.length, 3);
  assert.deepEqual(products, original.PRODUCTS);
  assert.deepEqual(reels, original.REELS);
  assert.deepEqual(videos, original.VIDEOS);
  assert.equal(products[0].mantra, 'ॐ ह्रीं नमः');
  assert.equal(siteContent, null);
});

test('site files use the catalogue when present and fall back without it', async () => {
  const { body } = await get();
  const data = siteFile('products-data.js');
  const content = siteFile('site-content.js');
  const changed = body.replace('"price":7499', '"price":111');
  assert.equal(runScripts(changed, content, data).PRODUCTS[0].price, 111);
  assert.equal(runScripts(content, data).PRODUCTS[0].price, 7499);
  assert.equal(runScripts(content).SITE_CONTENT, null);
});

test('a second import is refused and leaves edits alone; --replace resets them', async () => {
  await pool.query("UPDATE products SET name = 'Edited by admin' WHERE position = 0");
  await assert.rejects(importCatalog(pool), /already has products/);
  assert.equal((await catalog()).products[0].name, 'Edited by admin');
  await importCatalog(pool, { replace: true });
  assert.deepEqual((await catalog()).products, original.PRODUCTS);
});

test('hidden rows are left out and position sets the order', async () => {
  const [first, second] = original.PRODUCTS;
  await pool.query('UPDATE products SET active = false WHERE id = $1', [first.id]);
  await pool.query('UPDATE product_variants SET active = false WHERE product_id = $1 AND position = 0', [second.id]);
  await pool.query('UPDATE products SET position = -1 WHERE id = $1', [original.PRODUCTS.at(-1).id]);
  await pool.query("UPDATE media_items SET active = false WHERE id = 'reel-1'");
  const { products, reels } = await catalog();
  assert.equal(products.length, 13);
  assert.ok(!products.some((p) => p.id === first.id));
  assert.equal(products[0].id, original.PRODUCTS.at(-1).id);
  assert.deepEqual(products.find((p) => p.id === second.id).variants, second.variants.slice(1));
  assert.deepEqual(reels, original.REELS.slice(1));
  await importCatalog(pool, { replace: true });
});

test('markup and line separators are escaped but keep their value', async () => {
  const name = '</script><script>alert(1)</script> \u2028\u2029';
  await pool.query('UPDATE products SET name = $1 WHERE position = 0', [name]);
  const { body } = await get();
  assert.ok(!body.includes('<'));
  assert.ok(!body.includes('\u2028') && !body.includes('\u2029'));
  assert.equal(runScripts(body).CATALOG.products[0].name, name);
});

test('an unchanged catalogue answers 304', async () => {
  const { headers } = await get();
  assert.ok(headers.etag);
  const res = await get({ 'if-none-match': headers.etag });
  assert.equal(res.statusCode, 304);
  assert.equal(res.body, '');
});

test('siteContent is the highest version', async () => {
  await pool.query(`INSERT INTO site_content (version, store) VALUES
    (1800000000000, '{"k":"new"}'), (1700000000000, '{"k":"old"}')`);
  assert.deepEqual((await catalog()).siteContent, { version: 1800000000000, store: { k: 'new' } });
});

test('a stuck database fails fast so the page can fall back', async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN; LOCK TABLE products IN ACCESS EXCLUSIVE MODE');
    const res = await get();
    assert.equal(res.statusCode, 500);
    assert.equal(res.headers['cache-control'], 'no-store');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

test('health answers ok', async () => {
  const res = await app.inject('/api/v1/health');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { ok: true });
  assert.equal(res.headers['cache-control'], 'no-store');
});
