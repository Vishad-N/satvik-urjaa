import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { buildApp } from '../src/app.js';
import { createRazorpay } from '../src/razorpay.js';
import { config, customer, openShop } from './shop.js';

let shop;
before(async () => { shop = await openShop(); });
after(() => shop.close());

const count = async () => (await shop.rows('SELECT count(*)::int AS n FROM orders'))[0].n;

test('an order is stored and answered like the Vercel function did', async () => {
  const { product } = shop;
  const res = await shop.post('/api/v1/orders', shop.orderBody());
  assert.equal(res.statusCode, 200);
  const data = res.json();
  assert.deepEqual(Object.keys(data), ['order_id', 'amount', 'currency', 'key_id', 'receipt', 'items']);
  assert.equal(data.amount, product.price * 200);
  assert.equal(data.currency, 'INR');
  assert.equal(data.key_id, config.razorpayKeyId);
  assert.match(data.receipt, /^SU[0-9A-Z]{10,38}$/);
  assert.deepEqual(data.items, [`${product.name} (${product.variants[1]}) x2`]);

  const order = await shop.orderRow(data.order_id);
  assert.equal(order.status, 'created');
  assert.equal(order.receipt, data.receipt);
  assert.equal(order.amount_paise, data.amount);
  assert.equal(order.phone, '+919876543210');
  assert.equal(order.customer_name, customer.name);
  assert.deepEqual(await shop.rows('SELECT product_id, name, variant, unit_price_paise, qty FROM order_items WHERE order_id = $1', [order.id]),
    [{ product_id: product.id, name: product.name, variant: product.variants[1], unit_price_paise: product.price * 100, qty: 2 }]);
  assert.deepEqual(await shop.rows('SELECT old_status, new_status FROM order_events WHERE order_id = $1', [order.id]),
    [{ old_status: null, new_status: 'created' }]);

  const sent = shop.razorpay.orders.at(-1);
  assert.equal(sent.receipt, data.receipt);
  assert.equal(sent.notes.items, data.items[0]);
  assert.equal(sent.notes.address, '12 Temple Road, Bengaluru, Karnataka - 560001');
  assert.equal(sent.notes.gotra, 'Kashyap');
});

test('a long order spreads its items over several Razorpay notes', async () => {
  const items = Array.from({ length: 30 }, () => ({ id: shop.product.id, qty: 1, variant: shop.product.variants[0] }));
  const { order } = await shop.placeOrder({ items, total: shop.product.price * 30 });
  const { notes } = shop.razorpay.orders.at(-1);
  assert.ok(notes.items1);
  assert.equal(Object.keys(notes).filter((k) => k.startsWith('items')).map((k) => notes[k]).join(''), order.items.join('; '));
});

test('the price comes from the database, and a different total is refused', async () => {
  const { product } = shop;
  const before = await count();
  let res = await shop.post('/api/v1/orders', shop.orderBody({ total: 2, items: [{ id: product.id, qty: 2, price: 1 }] }));
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().code, 'price_changed');

  await shop.pool.query('UPDATE products SET price_paise = price_paise + 100 WHERE id = $1', [product.id]);
  res = await shop.post('/api/v1/orders', shop.orderBody());
  assert.equal(res.json().code, 'price_changed');
  assert.equal(await count(), before);
  await shop.pool.query('UPDATE products SET price_paise = price_paise - 100 WHERE id = $1', [product.id]);
});

test('unknown, hidden or withdrawn items are refused, never dropped', async () => {
  const { product } = shop;
  const before = await count();
  const good = { id: product.id, qty: 1 };
  const ask = async (bad) => {
    const res = await shop.post('/api/v1/orders', shop.orderBody({ items: [good, bad], total: product.price }));
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().code, 'unavailable');
    return res.json().error;
  };
  await ask({ id: 'no-such-product', qty: 1 });
  assert.match(await ask({ id: product.id, qty: 1, variant: 'Platinum' }), /Platinum/);
  await shop.pool.query('UPDATE product_variants SET active = false WHERE product_id = $1 AND position = 1', [product.id]);
  assert.ok((await ask({ id: product.id, qty: 1, variant: product.variants[1] })).includes(product.name));
  await shop.pool.query('UPDATE product_variants SET active = true WHERE product_id = $1', [product.id]);
  const other = shop.products.find((p) => p.id !== product.id);
  await shop.pool.query('UPDATE products SET active = false WHERE id = $1', [other.id]);
  assert.ok((await ask({ id: other.id, qty: 1 })).includes(other.name));
  await shop.pool.query('UPDATE products SET active = true WHERE id = $1', [other.id]);
  assert.equal(await count(), before);
});

test('no variant means the first active one', async () => {
  const { product } = shop;
  await shop.pool.query('UPDATE product_variants SET active = false WHERE product_id = $1 AND position = 0', [product.id]);
  const { order } = await shop.placeOrder({ items: [{ id: product.id, qty: 1, variant: '' }], total: product.price });
  assert.deepEqual(order.items, [`${product.name} (${product.variants[1]}) x1`]);
  await shop.pool.query('UPDATE product_variants SET active = true WHERE product_id = $1', [product.id]);

  await shop.pool.query(`INSERT INTO products (id, name, category, price_paise, mrp_paise, position) VALUES ('plain', 'Plain', 'x', 500, 500, 99)`);
  const plain = await shop.placeOrder({ items: [{ id: 'plain', qty: 1 }], total: 5 });
  assert.deepEqual(plain.order.items, ['Plain x1']);
});

test('bad input is refused with a message and nothing is stored', async () => {
  const before = await count();
  const line = { id: shop.product.id, qty: 1 };
  const bad = [
    { customer: { ...customer, name: '' } },
    { customer: { ...customer, phone: '12345' } },
    { customer: { ...customer, pincode: '5600' } },
    { items: [] },
    { items: Array(51).fill(line) },
    { items: [{ ...line, qty: 0 }] },
    { items: [{ ...line, qty: 21 }] },
    { items: [{ ...line, qty: 1.5 }] },
    { items: [null] },
    { total: undefined },
    { total: '100' },
  ];
  for (const changes of bad) {
    const res = await shop.post('/api/v1/orders', shop.orderBody(changes));
    assert.equal(res.statusCode, 400, JSON.stringify(changes));
    assert.ok(res.json().error);
  }
  const unreadable = await shop.post('/api/v1/orders', '{"customer": ');
  assert.equal(unreadable.statusCode, 400);
  assert.ok(unreadable.json().error);
  const huge = await shop.post('/api/v1/orders', JSON.stringify({ x: 'a'.repeat(70_000) }));
  assert.equal(huge.statusCode, 413);
  assert.equal(await count(), before);
});

test('when Razorpay fails the order is cancelled and its reason is only logged', async () => {
  shop.razorpay.fail = new Error('Authentication failed at Razorpay');
  const res = await shop.post('/api/v1/orders', shop.orderBody());
  shop.razorpay.fail = null;
  assert.equal(res.statusCode, 502);
  assert.ok(!res.body.includes('Authentication'));
  assert.ok(shop.logs.some((l) => l.includes('Authentication failed at Razorpay')));
  const [order] = await shop.rows('SELECT * FROM orders ORDER BY id DESC LIMIT 1');
  assert.equal(order.status, 'cancelled');
  assert.equal(order.razorpay_order_id, null);
  const events = await shop.rows('SELECT new_status FROM order_events WHERE order_id = $1 ORDER BY id', [order.id]);
  assert.deepEqual(events.map((e) => e.new_status), ['created', 'cancelled']);
});

test('without keys nothing is written', async () => {
  const before = await count();
  const app = await buildApp({ pool: shop.pool, logger: false });
  const res = await app.inject({ method: 'POST', url: '/api/v1/orders', payload: shop.orderBody() });
  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.json(), { error: 'not_configured' });
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/orders/verify', payload: {} })).statusCode, 503);
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/webhooks/razorpay', payload: {} })).statusCode, 503);
  assert.equal(await count(), before);
  await app.close();
});

test('verify refuses a bad signature', async () => {
  const { payment } = await shop.placeOrder();
  for (const signature of ['0'.repeat(64), 'nonsense', '']) {
    const res = await shop.verify(payment, signature);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.json(), { ok: false });
  }
  assert.equal((await shop.orderRow(payment.order_id)).status, 'created');
});

test('verify marks a captured payment paid', async () => {
  const { payment } = await shop.placeOrder();
  const res = await shop.verify(payment);
  const order = await shop.orderRow(payment.order_id);
  assert.deepEqual(res.json(), { ok: true, payment_id: payment.id, track_token: order.track_token });
  assert.equal(order.status, 'paid');
  assert.ok(order.paid_at);
  assert.deepEqual(await shop.paidCounts(payment.order_id), { events: 1, emails: 1 });
  const [mail] = await shop.rows('SELECT * FROM email_queue WHERE dedupe_key = $1', [`order-${order.id}-paid`]);
  assert.equal(mail.recipient, null);
  assert.equal(mail.reply_to, customer.email);
  assert.equal(mail.subject, `New paid order ${order.receipt} - Rs ${order.amount_paise / 100}`);
  assert.ok(mail.body.includes(`- ${shop.product.name} (${shop.product.variants[1]}) x2`));
  assert.ok(mail.body.includes('Address: 12 Temple Road, Bengaluru, Karnataka - 560001'));
});

test('verify leaves an order it cannot confirm to the webhook', async () => {
  const authorized = await shop.placeOrder();
  authorized.payment.status = 'authorized';
  const unfetchable = await shop.placeOrder();
  shop.razorpay.payments.delete(unfetchable.payment.id);
  const unknown = { id: 'pay_unknown', order_id: 'order_unknown' };
  const elsewhere = await shop.placeOrder();
  elsewhere.payment.order_id = 'order_other';
  const sent = { id: elsewhere.payment.id, order_id: elsewhere.order.order_id };

  for (const payment of [authorized.payment, unfetchable.payment, unknown, sent]) {
    const res = await shop.verify(payment);
    // The token comes with every order that is in the database.
    const [order] = await shop.rows('SELECT track_token FROM orders WHERE razorpay_order_id = $1', [payment.order_id]);
    assert.deepEqual(res.json(), { ok: true, payment_id: payment.id, ...order });
  }
  for (const { order } of [authorized, unfetchable, elsewhere]) {
    assert.equal((await shop.orderRow(order.order_id)).status, 'created');
  }
});

test('each limited route answers 429 per forwarded client', async () => {
  const from = { 'cloudfront-viewer-address': '203.0.113.9:443' };
  for (const [url, max] of [['/api/v1/orders', 20], ['/api/v1/leads', 10], ['/api/v1/orders/verify', 30]]) {
    for (let i = 0; i < max; i++) assert.notEqual((await shop.post(url, {}, from)).statusCode, 429, url);
    const res = await shop.post(url, {}, from);
    assert.equal(res.statusCode, 429, url);
    assert.match(res.json().error, /Too many requests/);
    assert.notEqual((await shop.post(url, {}, { 'cloudfront-viewer-address': '203.0.113.10:443' })).statusCode, 429);
  }
  for (let i = 0; i < 40; i++) assert.equal((await shop.app.inject({ url: '/api/v1/health', headers: from })).statusCode, 200);
});

test('a failing request puts no personal data or secrets in the log', async () => {
  // PostgreSQL would quote the whole row in this error's detail
  await shop.pool.query('ALTER TABLE orders ADD CONSTRAINT broken CHECK (false) NOT VALID');
  await shop.pool.query('ALTER TABLE leads ADD CONSTRAINT broken CHECK (false) NOT VALID');
  shop.logs.length = 0;
  const order = await shop.post('/api/v1/orders', shop.orderBody());
  const lead = await shop.post('/api/v1/leads', { type: 'kundli', name: customer.name, phone: customer.phone, birth: '1 May 1990, Mysuru' });
  await shop.pool.query('ALTER TABLE orders DROP CONSTRAINT broken');
  await shop.pool.query('ALTER TABLE leads DROP CONSTRAINT broken');
  for (const res of [order, lead]) {
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: 'Something went wrong. Please try again.' });
  }
  const log = shop.logs.join('');
  assert.ok(log.includes('broken'));
  for (const secret of ['Asha', '98765', 'asha@', 'Temple Road', 'Mysuru', 'Kashyap', config.razorpayKeySecret]) {
    assert.ok(!log.includes(secret), secret);
  }
});

test('the Razorpay client signs its calls and reports Razorpay\'s reason', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1
      ? Response.json({ id: 'order_1' })
      : Response.json({ error: { description: 'Amount too small' } }, { status: 400 });
  });
  const razorpay = createRazorpay(config);
  assert.deepEqual(await razorpay.createOrder({ amount: 100 }), { id: 'order_1' });
  await assert.rejects(razorpay.fetchPayment('pay_1'), /Amount too small/);
  assert.equal(calls[0].url, 'https://api.razorpay.com/v1/orders');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.authorization, `Basic ${Buffer.from('rzp_test_fake:fake-key-secret').toString('base64')}`);
  assert.ok(calls[0].options.signal);
  assert.equal(calls[1].url, 'https://api.razorpay.com/v1/payments/pay_1');
});
