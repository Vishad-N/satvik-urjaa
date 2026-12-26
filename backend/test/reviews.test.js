import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { openAdmin } from './admin-shop.js';

let shop;
let owner;
let staff;
before(async () => {
  shop = await openAdmin();
  owner = await shop.user('owner');
  staff = await shop.user('staff');
});
after(() => shop.close());

const review = (changes) => ({ author: 'Meera', city: 'Pune', rating: 5, title: 'Good', body: 'Very good.', ...changes });
const submit = (id, changes, headers) => shop.post(`/api/v1/products/${id}/reviews`, review(changes), headers);
const list = async (id, query = '') => (await shop.app.inject(`/api/v1/products/${id}/reviews${query}`)).json();
const total = async () => (await shop.rows('SELECT count(*)::int AS n FROM reviews'))[0].n;
const newest = async () => Number((await shop.rows('SELECT max(id) AS id FROM reviews'))[0].id);
const decide = (id, status, as = staff) => shop.call('PATCH', `/reviews/${id}`, { as, body: { status } });
const pending = async () => (await shop.call('GET', '/summary', { as: staff })).json().pending_reviews;
const other = () => shop.products.find((p) => p.id !== shop.product.id);

test('a review is public only while it is approved', async () => {
  const { id } = shop.product;
  assert.deepEqual(await list(id), { reviews: [], next: null, count: 0, average: null });
  const before = await pending();
  const script = '<script>alert(1)</script>';
  const res = await submit(id, { title: script, body: `Line one\r\nLine\u0007 two ${script}\u0000` });
  assert.deepEqual(res.json(), { ok: true });
  assert.equal(await pending(), before + 1);
  assert.equal((await list(id)).count, 0, 'pending is not public');

  const reviewId = await newest();
  const approved = await decide(reviewId, 'approved');
  assert.equal(approved.statusCode, 200);
  assert.ok(approved.json().review.decided_at);
  const page = await shop.app.inject(`/api/v1/products/${id}/reviews`);
  assert.equal(page.headers['cache-control'], 'public, max-age=60');
  assert.match(page.headers['content-type'], /^application\/json/);
  const [shown] = page.json().reviews;
  assert.deepEqual(Object.keys(shown), ['id', 'author', 'city', 'rating', 'title', 'body', 'verified', 'date']);
  assert.deepEqual([shown.title, shown.body, shown.verified], [script, `Line one\nLine  two ${script}`, false]);

  await decide(reviewId, 'rejected');
  assert.equal((await list(id)).count, 0);
  await decide(reviewId, 'pending');
  assert.equal((await list(id)).count, 0);
  assert.equal((await decide(reviewId, 'gone')).statusCode, 400);
  assert.equal((await decide(999999, 'approved')).statusCode, 404);
});

test('hidden and unknown products take no reviews, and the honeypot stores nothing', async () => {
  const hidden = other().id;
  const count = await total();
  await shop.pool.query('UPDATE products SET active = false WHERE id = $1', [hidden]);
  for (const id of [hidden, 'no-such-product']) assert.equal((await submit(id)).statusCode, 404, id);
  await shop.pool.query('UPDATE products SET active = true WHERE id = $1', [hidden]);
  const bot = await submit(shop.product.id, { website: 'http://spam.example' });
  assert.deepEqual([bot.statusCode, bot.json()], [200, { ok: true }]);
  assert.equal(await total(), count);
});

test('too long or missing text is refused, not cut', async () => {
  const { id } = shop.product;
  const count = await total();
  for (const change of [
    { author: '' }, { title: '  ' }, { body: '' }, { body: 5 },
    { author: 'a'.repeat(61) }, { city: 'c'.repeat(61) }, { title: 't'.repeat(121) }, { body: 'b'.repeat(2001) },
    { rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: '5' },
  ]) {
    assert.equal((await submit(id, change)).statusCode, 400, JSON.stringify(change).slice(0, 40));
  }
  assert.equal(await total(), count);
  const full = { author: 'a'.repeat(60), city: '', title: 't'.repeat(120), body: 'b'.repeat(2000), rating: 1 };
  assert.equal((await submit(id, full)).statusCode, 200);
});

test('new reviews are limited per client', async () => {
  const headers = { 'cloudfront-viewer-address': '198.51.100.2:443' };
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await submit(shop.product.id, {}, headers)).statusCode);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
});

test('verified needs a delivered order with the product, once', async () => {
  const { id } = shop.product;
  const { payment } = await shop.placeOrder();
  await shop.verify(payment);
  const order = await shop.orderRow(payment.order_id);
  const token = order.track_token;
  assert.equal((await submit(id, { order_token: token })).statusCode, 400, 'not delivered yet');
  await shop.call('PATCH', `/orders/${order.id}`, { as: owner, body: { from: 'paid', status: 'delivered' } });
  for (const [product, order_token] of [[other().id, token], [id, randomUUID()], [id, 'abc']]) {
    const res = await submit(product, { order_token });
    assert.equal(res.statusCode, 400);
    assert.match(res.json().error, /delivered order/);
  }
  assert.equal((await submit(id, { order_token: token })).statusCode, 200);
  const reviewId = await newest();
  const again = await submit(id, { order_token: token });
  assert.equal(again.statusCode, 409);
  assert.match(again.json().error, /already reviewed/);
  const tracked = (await shop.post('/api/v1/orders/track', { token })).json();
  assert.equal(tracked.items[0].reviewed, true);
  await decide(reviewId, 'approved');
  assert.equal((await list(id)).reviews[0].verified, true);
  assert.ok(!shop.logs.join('').includes(token));
});

test('count, average, pages and the newest three', async () => {
  const { id } = other();
  await shop.pool.query(
    `INSERT INTO reviews (product_id, author, rating, title, body, status)
     SELECT $1, 'A', CASE WHEN n <= 4 THEN 4 ELSE 5 END, 'T' || n, 'B', 'approved' FROM generate_series(1, 12) n`,
    [id],
  );
  const first = await list(id);
  assert.deepEqual([first.count, first.average, first.reviews.length, first.reviews[0].title], [12, 4.7, 10, 'T12']);
  const second = await list(id, `?before=${first.next}`);
  assert.deepEqual([second.reviews.map((r) => r.title), second.next, second.count], [['T2', 'T1'], null, 12]);
  assert.equal((await shop.app.inject(`/api/v1/products/${id}/reviews?before=x`)).statusCode, 400);

  const latest = async () => (await shop.app.inject('/api/v1/reviews')).json().reviews;
  const three = await latest();
  assert.deepEqual(three.map((r) => r.title), ['T12', 'T11', 'T10']);
  assert.deepEqual([three[0].product_id, three[0].product_name], [id, other().name]);
  assert.ok(!('order_id' in three[0]));
  await shop.pool.query('UPDATE products SET active = false WHERE id = $1', [id]);
  assert.ok((await latest()).every((r) => r.product_id !== id));
  await shop.pool.query('UPDATE products SET active = true WHERE id = $1', [id]);
});

test('the admin lists by status; only an owner deletes', async () => {
  const get = async (query) => (await shop.call('GET', `/reviews${query}`, { as: staff })).json();
  const all = await get('');
  const waiting = await get('?status=pending');
  assert.ok(all.reviews.length > waiting.reviews.length && waiting.reviews.length > 0);
  assert.ok(waiting.reviews.every((r) => r.status === 'pending' && r.product_name && 'verified' in r));
  assert.ok((await get(`?before=${all.reviews[0].id}`)).reviews.every((r) => r.id < all.reviews[0].id));
  const { id } = waiting.reviews[0];
  assert.equal((await shop.call('DELETE', `/reviews/${id}`, { as: staff })).statusCode, 403);
  assert.equal((await shop.call('DELETE', `/reviews/${id}`, { as: owner })).statusCode, 200);
  assert.equal((await shop.call('DELETE', `/reviews/${id}`, { as: owner })).statusCode, 404);
});
