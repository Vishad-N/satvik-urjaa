import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { openAdmin } from './admin-shop.js';
import { customer } from './shop.js';

let shop;
let owner;
before(async () => {
  shop = await openAdmin();
  owner = await shop.user('owner');
});
after(() => shop.close());

const track = (token) => shop.post('/api/v1/orders/track', { token });
const move = async (id, from, status, extra) => {
  const res = await shop.call('PATCH', `/orders/${id}`, { as: owner, body: { from, status, ...extra } });
  assert.equal(res.statusCode, 200, res.body);
};

test('a paid order is shown without personal data, and its token is never logged', async () => {
  const { payment } = await shop.placeOrder();
  const verified = (await shop.verify(payment)).json();
  const row = await shop.orderRow(payment.order_id);
  assert.equal(verified.track_token, row.track_token);
  await move(row.id, 'paid', 'dispatched', { courier: 'India Post', tracking_number: 'EE1' });
  await move(row.id, 'dispatched', 'energizing');

  const res = await track(row.track_token);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  const order = res.json();
  assert.deepEqual(Object.keys(order), ['receipt', 'status', 'amount', 'refunded', 'created_at', 'paid_at', 'items', 'tracking_number', 'courier', 'history']);
  assert.deepEqual(Object.keys(order.items[0]), ['product_id', 'name', 'variant', 'qty', 'price', 'reviewed']);
  assert.deepEqual([order.status, order.amount, order.refunded, order.courier, order.tracking_number],
    ['energizing', shop.product.price * 2, 0, 'India Post', 'EE1']);
  assert.deepEqual(order.history.map((s) => Object.keys(s).join()), ['status,at', 'status,at']);
  assert.deepEqual(order.history.map((s) => s.status), ['paid', 'energizing'], 'a step taken back is not shown');
  for (const secret of [...Object.values(customer), '9876543210', payment.id, payment.order_id]) {
    assert.ok(!res.body.includes(secret), secret);
  }
  assert.equal((await shop.call('GET', `/orders/${row.id}`, { as: owner })).json().order.track_token, row.track_token);
  for (const url of ['/orders', '/orders.csv']) assert.ok(!(await shop.call('GET', url, { as: owner })).body.includes(row.track_token), url);
  assert.ok(!shop.logs.join('').includes(row.track_token));
});

test('an order still being confirmed is shown; refunds are counted', async () => {
  const { payment } = await shop.placeOrder();
  payment.status = 'authorized';
  const verified = (await shop.verify(payment)).json();
  const created = (await track(verified.track_token)).json();
  assert.deepEqual([created.status, created.paid_at, created.history], ['created', null, []]);
  payment.status = 'captured';
  await shop.webhook('order.paid', payment);
  await shop.webhook('refund.processed', { ...payment, status: 'refunded', amount_refunded: payment.amount });
  const refunded = (await track(verified.track_token)).json();
  assert.deepEqual([refunded.status, refunded.refunded, refunded.history.map((s) => s.status)], ['refunded', refunded.amount, ['paid']]);
});

test('unknown, malformed and cancelled orders get the same answer', async () => {
  const { payment } = await shop.placeOrder();
  const row = await shop.orderRow(payment.order_id);
  await shop.pool.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [row.id]);
  const unknown = await track(randomUUID());
  assert.equal(unknown.statusCode, 404);
  for (const token of [row.track_token, 'abc', '', 5, null, undefined, [row.track_token], `${row.track_token} `]) {
    const res = await track(token);
    assert.equal(res.statusCode, 404, String(token));
    assert.equal(res.body, unknown.body);
    assert.equal(res.headers['cache-control'], 'no-store');
  }
});

test('tracking is limited per client', async () => {
  const headers = { 'cloudfront-viewer-address': '198.51.100.3:443' };
  let last;
  for (let i = 0; i < 61; i++) last = await shop.post('/api/v1/orders/track', { token: 'x' }, headers);
  assert.equal(last.statusCode, 429);
  assert.equal(last.headers['cache-control'], 'no-store');
});
