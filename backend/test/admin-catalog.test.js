import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { openAdmin } from './admin-shop.js';
import { runScripts } from './helpers.js';

let shop;
let owner;
before(async () => {
  shop = await openAdmin();
  owner = await shop.user('owner');
});
after(() => shop.close());

const api = (method, url, body) => shop.call(method, url, { as: owner, body });
const catalog = async () => runScripts((await shop.app.inject('/api/v1/catalog.js')).body).CATALOG;
const products = async () => (await api('GET', '/products')).json().products;
const media = async () => (await api('GET', '/media')).json().media;
const newProduct = (changes) => ({
  name: 'नया रुद्राक्ष', category: 'mala', price: 99.5, mrp: 120, active: true, details: {},
  variants: [{ name: 'One', active: true }, { name: 'Two', active: false }], ...changes,
});

test('a new product is placed first and appears in catalog.js', async () => {
  const res = await api('POST', '/products', newProduct());
  assert.equal(res.statusCode, 200);
  const { product } = res.json();
  assert.match(product.id, /^product-[a-f0-9]{6}$/);
  assert.equal(product.price, 99.5);
  assert.equal((await products())[0].id, product.id);
  const shown = (await catalog()).products[0];
  assert.equal(shown.id, product.id);
  assert.deepEqual(shown.variants, ['One']);
  const named = await api('POST', '/products', newProduct({ name: '5 Mukhi  "Special" <b>' }));
  assert.match(named.json().product.id, /^5-mukhi-special-b-[a-f0-9]{6}$/);
});

test('an edit appears, a stale edit is refused, a hidden product disappears', async () => {
  const [, , product] = await products();
  const edit = { ...product, name: 'Renamed', details: { ...product.details, image: 'https://example.com/a.jpg' } };
  const first = await api('PUT', `/products/${product.id}`, edit);
  assert.equal(first.statusCode, 200);
  assert.notEqual(first.json().product.updated_at, product.updated_at);
  const shown = (await catalog()).products.find((p) => p.id === product.id);
  assert.equal(shown.name, 'Renamed');
  assert.equal(shown.image, 'https://example.com/a.jpg');

  const stale = await api('PUT', `/products/${product.id}`, edit);
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.json().code, 'conflict');

  assert.equal((await api('PUT', `/products/${product.id}`, { ...first.json().product, active: false })).statusCode, 200);
  assert.ok(!(await catalog()).products.some((p) => p.id === product.id));
  assert.ok((await products()).some((p) => p.id === product.id && !p.active));
});

test('bad product fields are refused', async () => {
  const bad = [
    { name: ' ' }, { category: 'x'.repeat(41) }, { price: 0 }, { price: '5' }, { price: 1.234 }, { mrp: 1000000.01 },
    { variants: [{ name: 'A', active: true }, { name: 'A', active: true }] },
    { variants: Array.from({ length: 31 }, (_, i) => ({ name: `v${i}`, active: true })) },
    { details: { unknown: 'x' } }, { details: { rating: 6 } }, { details: { reviewsCount: -1 } }, { details: { rating: '4' } },
    { details: { desc: 'x'.repeat(5001) } }, { details: { benefits: Array(31).fill('a') } }, { details: { benefits: [1] } },
    { details: { image: 'http://example.com/a.jpg' } }, { details: { image: "assets/a');alert(1)//.jpg" } },
    { details: { image: 'assets/a&#39;.jpg' } }, { details: { gallery: ['assets/a b.jpg'] } },
    { details: { gallery: ['javascript:alert(1)'] } },
  ];
  const count = (await products()).length;
  for (const change of bad) {
    assert.equal((await api('POST', '/products', newProduct(change))).statusCode, 400, JSON.stringify(change).slice(0, 80));
  }
  assert.equal((await products()).length, count);
});

test('products are reordered only with the full list', async () => {
  const ids = (await products()).map((p) => p.id);
  const reversed = [...ids].reverse();
  for (const wrong of [ids.slice(1), [...ids, 'x'], [...ids.slice(1), ids[1]]]) {
    assert.equal((await api('PUT', '/products/order', { ids: wrong })).statusCode, 409);
  }
  assert.equal((await api('PUT', '/products/order', { ids: reversed })).statusCode, 200);
  assert.deepEqual((await products()).map((p) => p.id), reversed);
});

test('reels and videos: add, edit, hide, reorder', async () => {
  const [{ id: productId }] = await products();
  const added = await api('POST', '/media', { type: 'reel', title: 'नया', productId, active: true, details: { thumb: 'assets/a.jpg' } });
  assert.equal(added.statusCode, 200);
  const { item } = added.json();
  assert.match(item.id, /^reel-[a-f0-9]{6}$/);
  assert.equal((await catalog()).reels[0].id, item.id);
  assert.equal((await api('PUT', `/media/${item.id}`, { ...item, title: 'Changed' })).statusCode, 200);
  assert.equal((await api('PUT', `/media/${item.id}`, item)).statusCode, 409);
  const [now] = (await media()).filter((m) => m.id === item.id);
  assert.equal((await api('PUT', `/media/${item.id}`, { ...now, productId: 'nothing' })).statusCode, 400);
  assert.equal((await api('PUT', `/media/${item.id}`, { ...now, type: 'video' })).statusCode, 400);
  assert.equal((await api('PUT', `/media/${item.id}`, { ...now, active: false })).statusCode, 200);
  assert.ok(!(await catalog()).reels.some((r) => r.id === item.id));

  const ids = (await media()).filter((m) => m.type === 'video').map((m) => m.id).reverse();
  assert.equal((await api('PUT', '/media/order', { type: 'reel', ids })).statusCode, 409);
  assert.equal((await api('PUT', '/media/order', { type: 'video', ids })).statusCode, 200);
  assert.deepEqual((await catalog()).videos.map((v) => v.id), ids);
});

test('content: draft, publish and restore', async () => {
  const content = async () => (await api('GET', '/content')).json();
  const save = (store, revision) => api('PUT', '/content/draft', { store, revision });
  assert.equal((await save({ satvikurja_content: '{"a":1}' }, 0)).json().revision, 1);
  assert.equal((await save({ satvikurja_content: '{}' }, 0)).statusCode, 409);
  for (const store of [{ satvikurja_admin_products: '[]' }, { satvikurja_content: 'not json' }, { satvikurja_content: {} }]) {
    assert.equal((await save(store, 1)).statusCode, 400);
  }
  assert.equal((await save({ satvikurja_content: JSON.stringify('x'.repeat(1024 * 1024)) }, 1)).statusCode, 413);
  assert.equal((await save({ satvikurja_content: JSON.stringify('x'.repeat(100_000)) }, 1)).json().revision, 2);
  assert.equal((await save({ satvikurja_content: '{"a":1}' }, 2)).json().revision, 3);

  assert.equal((await api('POST', '/content/publish', { revision: 2 })).statusCode, 409);
  const first = (await api('POST', '/content/publish', { revision: 3 })).json().version;
  assert.deepEqual((await catalog()).siteContent, { version: first, store: { satvikurja_content: '{"a":1}' } });
  assert.equal((await save({ satvikurja_content: '{"a":2}' }, 3)).statusCode, 200);
  await shop.pool.query('UPDATE site_content SET version = version + 1000000 WHERE version = $1', [first]);
  const second = (await api('POST', '/content/publish', { revision: 4 })).json().version;
  assert.equal(second, first + 1000001);

  const restored = await api('POST', '/content/restore', { version: first + 1000000, revision: 4 });
  assert.equal(restored.json().revision, 5);
  assert.equal((await catalog()).siteContent.version, second, 'restoring does not publish');
  const { draft, versions } = await content();
  assert.deepEqual(draft.store, { satvikurja_content: '{"a":1}' });
  assert.equal(versions[0].version, second);
  assert.equal(versions[0].published_by_name, 'Test owner 1');
  assert.equal((await api('POST', '/content/restore', { version: 1, revision: 5 })).statusCode, 404);
});

test('uploads keep only real pictures and serve them safely', async () => {
  const upload = (body, type = 'image/png') => shop.call('POST', '/uploads', { as: owner, body, headers: { 'content-type': type } });
  const pictures = {
    png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]),
    jpg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]),
    webp: Buffer.from('RIFF0000WEBPVP8 '),
  };
  for (const [ext, bytes] of Object.entries(pictures)) {
    const res = await upload(bytes, 'application/json');
    assert.equal(res.statusCode, 200, ext);
    const { url } = res.json();
    assert.match(url, new RegExp(`^/api/v1/media/[a-f0-9]{64}\\.${ext}$`));
    assert.equal((await upload(bytes)).json().url, url);
    const served = await shop.app.inject(url);
    assert.equal(served.statusCode, 200);
    assert.equal(served.headers['content-type'], ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
    assert.equal(served.headers['x-content-type-options'], 'nosniff');
    assert.equal(served.headers['cache-control'], 'public, max-age=31536000, immutable');
    assert.deepEqual(served.rawPayload, bytes);
  }
  for (const fake of [Buffer.from('<svg onload="alert(1)"/>'), Buffer.from('GIF89a'), Buffer.from('<?php'), Buffer.alloc(0)]) {
    assert.equal((await upload(fake)).statusCode, 400);
  }
  assert.equal((await upload(Buffer.concat([pictures.png, Buffer.alloc(5 * 1024 * 1024)]))).statusCode, 413);
  assert.equal((await fs.readdir(shop.mediaDir)).length, 3);
  const names = ['..%2f..%2fpackage.json', '..%5c..%5cpackage.json', `${'a'.repeat(64)}.svg`, `${'a'.repeat(64)}.png`, 'x.png'];
  for (const name of names) {
    const res = await shop.app.inject(`/api/v1/media/${name}`);
    assert.equal(res.statusCode, 404, name);
    assert.equal(res.headers['cache-control'], 'no-store', name);
  }
});
