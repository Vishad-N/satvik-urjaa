import { randomBytes } from 'node:crypto';
import { withTransaction } from './db.js';
import { itemLine } from './email.js';
import { safeError } from './errors.js';
import { asObject, clean } from './input.js';
import { markPaid, setStatus } from './payments.js';
import { signatureMatches } from './razorpay.js';

const EMPTY_BAG = 'Your bag is empty or has items that are no longer available.';

class Refusal extends Error {
  constructor(status, body) {
    super(body.error);
    this.status = status;
    this.body = body;
  }
}
const invalid = (error) => new Refusal(400, { error });
const unavailable = (error) => new Refusal(409, { error, code: 'unavailable' });

function readCustomer(c) {
  const customer = {
    name: clean(c.name, 80), phone: clean(c.phone, 20).replace(/[^\d+]/g, ''), email: clean(c.email, 100),
    address: clean(c.address, 250), pincode: clean(c.pincode, 10), city: clean(c.city, 60), state: clean(c.state, 60), gotra: clean(c.gotra, 60),
  };
  if (!customer.name || customer.phone.replace(/\D/g, '').length < 10 || !customer.address || !/^\d{6}$/.test(customer.pincode)) {
    throw invalid('Please fill name, a 10-digit mobile number, address and a 6-digit pincode.');
  }
  return customer;
}

function readItems(items) {
  if (!Array.isArray(items) || !items.length) throw invalid(EMPTY_BAG);
  if (items.length > 50) throw invalid('Your bag has too many items. Please place more than one order.');
  return items.map(asObject).map(({ id, qty, variant }) => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw invalid('Each item can be ordered 1 to 20 at a time.');
    return { id: String(id), qty, variant };
  });
}

// Names, prices and options come from the database only.
async function priceLines(pool, items) {
  const { rows } = await pool.query(
    `SELECT id, name, price_paise, active,
            ARRAY(SELECT v.name FROM product_variants v
                   WHERE v.product_id = products.id AND v.active ORDER BY v.position) AS variants
       FROM products WHERE id = ANY($1)`,
    [items.map((item) => item.id)],
  );
  const products = new Map(rows.map((p) => [p.id, p]));
  return items.map(({ id, qty, variant }) => {
    const p = products.get(id);
    if (!p) throw unavailable('An item in your bag is no longer available and has been left out. Please check the total and try again.');
    if (!p.active) throw unavailable(`${p.name} is no longer available and has been left out. Please check the total and try again.`);
    const chosen = variant == null || variant === '' ? p.variants[0] ?? '' : variant;
    if (chosen !== '' && !p.variants.includes(chosen)) {
      const label = typeof chosen === 'string' ? ` (${clean(chosen, 80)})` : '';
      throw unavailable(`${p.name}${label} is no longer available and has been left out. Please check the total and try again.`);
    }
    return { productId: p.id, name: p.name, variant: chosen, unitPrice: p.price_paise, qty };
  });
}

async function saveOrder(pool, { receipt, amount, customer, lines }) {
  return withTransaction(pool, async (client) => {
    const { rows: [order] } = await client.query(
      `INSERT INTO orders (receipt, amount_paise, customer_name, phone, email, address, city, state, pincode, gotra)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id, status`,
      [receipt, amount, customer.name, customer.phone, customer.email, customer.address,
        customer.city, customer.state, customer.pincode, customer.gotra],
    );
    for (const [position, line] of lines.entries()) {
      await client.query(
        `INSERT INTO order_items (order_id, position, product_id, name, variant, unit_price_paise, qty)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [order.id, position, line.productId, line.name, line.variant, line.unitPrice, line.qty],
      );
    }
    await client.query(
      `INSERT INTO order_events (order_id, new_status, actor) VALUES ($1, 'created', 'checkout')`,
      [order.id],
    );
    return order;
  });
}

// Enough to rebuild the order from Razorpay alone if the database is lost.
function razorpayNotes(customer, items) {
  const notes = {
    name: customer.name, phone: customer.phone, email: customer.email,
    address: `${customer.address}, ${customer.city}, ${customer.state} - ${customer.pincode}`.slice(0, 250),
    gotra: customer.gotra,
  };
  // Razorpay allows 15 notes of 256 characters, so a long order spans several
  const joined = items.join('; ');
  for (let i = 0; i < 10 && i * 250 < joined.length; i++) notes[i ? `items${i}` : 'items'] = joined.slice(i * 250, i * 250 + 250);
  return notes;
}

export function orderRoutes(app, { pool, config, razorpay }) {
  const configured = () => Boolean(config.razorpayKeyId && config.razorpayKeySecret);

  app.post('/api/v1/orders', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request, reply) => {
    if (!configured()) return reply.code(503).send({ error: 'not_configured' });
    const body = asObject(request.body);
    let customer;
    let lines;
    let amount;
    try {
      customer = readCustomer(asObject(body.customer));
      const items = readItems(body.items);
      if (!Number.isFinite(body.total) || body.total <= 0) throw invalid('Please refresh the page and try again.');
      lines = await priceLines(pool, items);
      amount = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
      if (Math.round(body.total * 100) !== amount) {
        throw new Refusal(409, { error: 'Prices have changed. Please check the new total and try again.', code: 'price_changed' });
      }
    } catch (err) {
      if (err instanceof Refusal) return reply.code(err.status).send(err.body);
      throw err;
    }

    const receipt = `SU${Date.now().toString(36)}${randomBytes(5).toString('hex')}`.toUpperCase();
    const items = lines.map(itemLine);
    const order = await saveOrder(pool, { receipt, amount, customer, lines });

    // Taken before the call, so checkout gets the key the order was made with.
    const keyId = config.razorpayKeyId;
    let created;
    try {
      created = await razorpay.createOrder({ amount, currency: 'INR', receipt, notes: razorpayNotes(customer, items) });
      if (!created?.id) throw new Error('Razorpay replied without an order id');
    } catch (err) {
      request.log.error({ order: receipt, reason: err.message }, 'Razorpay order not created');
      await withTransaction(pool, (client) => setStatus(client, order, 'cancelled', 'checkout'));
      return reply.code(502).send({ error: 'Could not start the payment. Please try again.' });
    }
    await pool.query('UPDATE orders SET razorpay_order_id = $2, updated_at = now() WHERE id = $1', [order.id, created.id]);

    return { order_id: created.id, amount: created.amount, currency: created.currency, key_id: keyId, receipt, items };
  });

  app.post('/api/v1/orders/verify', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (request, reply) => {
    if (!config.razorpayKeySecret) return reply.code(503).send({ error: 'not_configured' });
    const b = asObject(request.body);
    const orderId = String(b.razorpay_order_id || '');
    const paymentId = String(b.razorpay_payment_id || '');
    const signature = String(b.razorpay_signature || '');
    if (!orderId || !paymentId || !signatureMatches(config.razorpayKeySecret, `${orderId}|${paymentId}`, signature)) {
      return reply.code(400).send({ ok: false });
    }

    // From here the buyer has provably paid. Whatever cannot be confirmed now
    // is left to the webhook.
    const paid = { ok: true, payment_id: paymentId };
    try {
      const { rows: [found] } = await pool.query('SELECT track_token FROM orders WHERE razorpay_order_id = $1', [orderId]);
      if (!found) {
        request.log.warn({ payment: paymentId }, 'verified payment for an order that is not in the database');
        return paid;
      }
      // The signature has shown this is the buyer.
      paid.track_token = found.track_token;
      const payment = await razorpay.fetchPayment(paymentId);
      if (payment.status !== 'captured' || payment.order_id !== orderId) {
        request.log.warn({ payment: paymentId, status: payment.status }, 'payment is not captured for this order yet');
        return paid;
      }
      await withTransaction(pool, (client) => markPaid(client, {
        razorpayOrderId: orderId, payment: { ...payment, id: paymentId }, actor: 'verify', config, log: request.log,
      }));
    } catch (err) {
      request.log.error({ payment: paymentId, failure: safeError(err) }, 'payment verified but not recorded; left to the webhook');
    }
    return paid;
  });
}
