import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import net from 'node:net';
import { after, test } from 'node:test';
import { buildApp } from '../src/app.js';
import { createPool } from '../src/db.js';

// A port that was free a moment ago, so nothing is listening on it.
const port = await new Promise((resolve) => {
  const server = net.createServer().listen(0, '127.0.0.1', () => {
    const found = server.address().port;
    server.close(() => resolve(found));
  });
});
const pool = createPool(`postgres://someuser:topsecret@127.0.0.1:${port}/nowhere`);
const logged = [];
const app = await buildApp({ pool, logger: { stream: { write: (line) => logged.push(line) } } });
after(async () => {
  await app.close();
  await pool.end();
});

test('health answers 503', async () => {
  const res = await app.inject('/api/v1/health');
  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.json(), { ok: false });
  assert.equal(res.headers['cache-control'], 'no-store');
});

test('catalogue answers a harmless 500, logs the error and leaks nothing', async () => {
  const res = await app.inject('/api/v1/catalog.js');
  assert.equal(res.statusCode, 500);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(res.body, '/* catalogue unavailable */\n');
  assert.ok(logged.some((line) => line.includes('ECONNREFUSED')));
});

test('a buyer whose payment is proven is not told it failed when the database is down', async () => {
  const config = { razorpayKeyId: 'rzp_test', razorpayKeySecret: 'secret' };
  const shop = await buildApp({ pool, config, razorpay: {}, logger: false });
  const signature = createHmac('sha256', 'secret').update('order_1|pay_1').digest('hex');
  const res = await shop.inject({
    method: 'POST',
    url: '/api/v1/orders/verify',
    payload: { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: signature },
  });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { ok: true, payment_id: 'pay_1' });
  await shop.close();
});
