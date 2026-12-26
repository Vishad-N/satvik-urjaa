// A database with the catalogue in it, the app, and a Razorpay stand-in.
import { createHmac, randomBytes } from 'node:crypto';
import { buildApp } from '../src/app.js';
import { importCatalog } from '../src/import-catalog.js';
import { migrate } from '../src/migrate.js';
import { freshDatabase } from './helpers.js';

export const config = {
  razorpayKeyId: 'rzp_test_fake',
  razorpayKeySecret: 'fake-key-secret',
  razorpayWebhookSecret: 'fake-webhook-secret',
  resendApiKey: 'fake-resend-key',
  notifyEmail: 'owner@example.com',
};

export const customer = {
  name: 'Asha Verma', phone: '+91 98765 43210', email: 'asha@example.com', address: '12 Temple Road',
  pincode: '560001', city: 'Bengaluru', state: 'Karnataka', gotra: 'Kashyap',
};

export function fakeRazorpay() {
  const fake = {
    orders: [],
    payments: new Map(),
    fail: null,
    refunds: [],
    refundFail: null,
    async refundPayment(id, amount) {
      fake.refunds.push({ id, amount });
      if (fake.refundFail) throw fake.refundFail;
      return { id: `rfnd_${randomBytes(7).toString('hex')}` };
    },
    async createOrder(order) {
      if (fake.fail) throw fake.fail;
      fake.orders.push(order);
      return { id: `order_${randomBytes(7).toString('hex')}`, amount: order.amount, currency: order.currency };
    },
    async fetchPayment(id) {
      if (!fake.payments.has(id)) throw new Error('Razorpay replied 500');
      return fake.payments.get(id);
    },
  };
  return fake;
}

// A different IPv6 network each time, so tests do not share a rate limit.
export const randomAddress = () => `2001:db8:${randomBytes(2).toString('hex')}:${randomBytes(2).toString('hex')}::1:443`;

export const sign = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');

export async function openShop(options = {}) {
  const pool = await freshDatabase();
  await migrate(pool);
  await importCatalog(pool);
  const razorpay = fakeRazorpay();
  const logs = [];
  const logger = { stream: { write: (line) => logs.push(line) } };
  const app = await buildApp({ pool, config, razorpay, logger, ...options });
  const { rows: products } = await pool.query(
    `SELECT id, name, price_paise / 100 AS price,
            ARRAY(SELECT v.name FROM product_variants v WHERE v.product_id = products.id ORDER BY v.position) AS variants
       FROM products ORDER BY position`,
  );

  // Every request gets its own client address unless a test sets one.
  const post = (url, payload, headers = {}) => app.inject({
    method: 'POST', url, payload,
    headers: { 'content-type': 'application/json', 'cloudfront-viewer-address': randomAddress(), ...headers },
  });

  const rows = async (sql, params) => (await pool.query(sql, params)).rows;
  const product = products.find((p) => p.variants.length > 1);
  const orderBody = (changes = {}) => ({
    items: [{ id: product.id, qty: 2, variant: product.variants[1] }],
    customer,
    total: product.price * 2,
    ...changes,
  });

  // Places an order and returns it with a captured payment known to the fake.
  async function placeOrder(changes) {
    const res = await post('/api/v1/orders', orderBody(changes));
    if (res.statusCode !== 200) throw new Error(`order failed: ${res.body}`);
    const order = res.json();
    const payment = {
      id: `pay_${randomBytes(7).toString('hex')}`, order_id: order.order_id, amount: order.amount,
      currency: 'INR', status: 'captured', method: 'upi', amount_refunded: 0,
    };
    razorpay.payments.set(payment.id, payment);
    return { order, payment };
  }

  const verify = (payment, signature) => post('/api/v1/orders/verify', {
    razorpay_order_id: payment.order_id,
    razorpay_payment_id: payment.id,
    razorpay_signature: signature ?? sign(config.razorpayKeySecret, `${payment.order_id}|${payment.id}`),
  });

  function webhook(event, payment, { eventId = randomBytes(8).toString('hex'), raw, signature } = {}) {
    const body = raw ?? JSON.stringify({
      event,
      payload: { payment: { entity: payment }, order: { entity: { id: payment.order_id } } },
    });
    return post('/api/v1/webhooks/razorpay', body, {
      'x-razorpay-signature': signature ?? sign(config.razorpayWebhookSecret, body),
      ...(eventId && { 'x-razorpay-event-id': eventId }),
    });
  }

  const orderRow = async (razorpayOrderId) =>
    (await rows('SELECT * FROM orders WHERE razorpay_order_id = $1', [razorpayOrderId]))[0];
  const paidCounts = async (razorpayOrderId) => (await rows(
    `SELECT (SELECT count(*)::int FROM order_events e WHERE e.order_id = o.id AND e.new_status = 'paid') AS events,
            (SELECT count(*)::int FROM email_queue WHERE dedupe_key = 'order-' || o.id || '-paid') AS emails
       FROM orders o WHERE razorpay_order_id = $1`,
    [razorpayOrderId],
  ))[0];

  const close = async () => {
    await app.close();
    await pool.end();
  };

  return { pool, app, razorpay, logs, products, product, post, rows, orderBody, placeOrder, verify, webhook, orderRow, paidCounts, close };
}
