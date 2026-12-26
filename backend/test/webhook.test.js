import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { config, openShop, sign } from './shop.js';

let shop;
before(async () => { shop = await openShop(); });
after(() => shop.close());

const status = async (payment) => (await shop.orderRow(payment.order_id)).status;
const events = async () => (await shop.rows('SELECT count(*)::int AS n FROM webhook_events'))[0].n;
const refunded = (payment, amount) => ({ ...payment, amount_refunded: amount, status: amount === payment.amount ? 'refunded' : 'captured' });
const paymentRow = async (payment) =>
  (await shop.rows('SELECT status, refunded_paise FROM payments WHERE razorpay_payment_id = $1', [payment.id]))[0];

test('a missing or wrong signature is refused', async () => {
  const { payment } = await shop.placeOrder();
  for (const signature of ['', '0'.repeat(64)]) {
    assert.equal((await shop.webhook('order.paid', payment, { signature })).statusCode, 400);
  }
  assert.equal(await status(payment), 'created');
  assert.equal(await events(), 0);
});

test('order.paid marks the order paid once, however often it arrives', async () => {
  const { payment } = await shop.placeOrder();
  for (let i = 0; i < 2; i++) {
    assert.equal((await shop.webhook('order.paid', payment, { eventId: 'evt_same' })).statusCode, 200);
  }
  await shop.webhook('order.paid', payment);
  assert.equal(await status(payment), 'paid');
  assert.deepEqual(await shop.paidCounts(payment.order_id), { events: 1, emails: 1 });
  assert.equal((await paymentRow(payment)).status, 'captured');
});

test('without an event id header the body identifies the event', async () => {
  const { payment } = await shop.placeOrder();
  const before = await events();
  await shop.webhook('order.paid', payment, { eventId: null });
  await shop.webhook('order.paid', payment, { eventId: null });
  assert.equal(await events(), before + 1);
});

test('verify and webhook together give one event and one email', async () => {
  const placed = await Promise.all(Array.from({ length: 5 }, () => shop.placeOrder()));
  await Promise.all(placed.flatMap(({ payment }) => [shop.verify(payment), shop.webhook('order.paid', payment)]));
  for (const { payment } of placed) {
    assert.equal(await status(payment), 'paid');
    assert.deepEqual(await shop.paidCounts(payment.order_id), { events: 1, emails: 1 });
  }
});

test('a wrong amount or currency is not marked paid', async () => {
  for (const change of [{ amount: 100 }, { currency: 'USD' }]) {
    const { payment } = await shop.placeOrder();
    Object.assign(payment, change);
    assert.equal((await shop.webhook('order.paid', payment)).statusCode, 200);
    await shop.verify(payment);
    assert.equal(await status(payment), 'created');
    assert.deepEqual(await shop.paidCounts(payment.order_id), { events: 0, emails: 0 });
  }
});

test('a failure rolls everything back so Razorpay can retry', async () => {
  const { payment } = await shop.placeOrder();
  await shop.pool.query('ALTER TABLE email_queue ADD CONSTRAINT broken CHECK (false) NOT VALID');
  const res = await shop.webhook('order.paid', payment, { eventId: 'evt_retry' });
  assert.equal(res.statusCode, 500);
  assert.equal(await status(payment), 'created');
  assert.equal((await shop.rows("SELECT 1 FROM webhook_events WHERE event_id = 'evt_retry'")).length, 0);
  assert.equal(await paymentRow(payment), undefined);
  await shop.pool.query('ALTER TABLE email_queue DROP CONSTRAINT broken');
  assert.equal((await shop.webhook('order.paid', payment, { eventId: 'evt_retry' })).statusCode, 200);
  assert.equal(await status(payment), 'paid');
});

test('a partial refund keeps the status; a full one refunds, and late events cannot undo it', async () => {
  const { payment } = await shop.placeOrder();
  await shop.webhook('order.paid', payment);
  await shop.webhook('refund.processed', refunded(payment, 500));
  assert.equal(await status(payment), 'paid');
  assert.equal((await paymentRow(payment)).refunded_paise, 500);
  await shop.webhook('refund.processed', refunded(payment, payment.amount));
  assert.equal(await status(payment), 'refunded');
  await shop.webhook('refund.processed', refunded(payment, 500));
  await shop.webhook('order.paid', payment);
  assert.equal(await status(payment), 'refunded');
  assert.deepEqual(await paymentRow(payment), { status: 'refunded', refunded_paise: payment.amount });
  const history = await shop.rows(
    'SELECT new_status FROM order_events WHERE order_id = $1 ORDER BY id', [(await shop.orderRow(payment.order_id)).id]);
  assert.deepEqual(history.map((e) => e.new_status), ['created', 'paid', 'refunded']);
});

test('a full refund arriving before order.paid wins', async () => {
  const { payment } = await shop.placeOrder();
  await shop.webhook('refund.processed', refunded(payment, payment.amount));
  await shop.webhook('order.paid', payment);
  assert.equal(await status(payment), 'refunded');
});

test('a dispatched order is not moved back to paid', async () => {
  const { payment } = await shop.placeOrder();
  await shop.pool.query("UPDATE orders SET status = 'dispatched' WHERE razorpay_order_id = $1", [payment.order_id]);
  await shop.webhook('order.paid', payment);
  assert.equal(await status(payment), 'dispatched');
});

test('refunding a second, duplicate payment does not refund the order', async () => {
  const { payment } = await shop.placeOrder();
  await shop.webhook('order.paid', payment);
  const duplicate = { ...payment, id: 'pay_duplicate' };
  await shop.webhook('refund.processed', refunded(duplicate, duplicate.amount));
  assert.equal(await status(payment), 'paid');
});

test('unknown orders and other events answer 200', async () => {
  const stranger = { id: 'pay_x', order_id: 'order_x', amount: 100, currency: 'INR', status: 'captured' };
  for (const event of ['order.paid', 'refund.processed', 'payment.failed']) {
    assert.equal((await shop.webhook(event, stranger)).statusCode, 200, event);
  }
  const raw = JSON.stringify({ event: 'order.paid' });
  assert.equal((await shop.webhook('order.paid', stranger, { raw })).statusCode, 200);
});

test('the signature is checked on the exact bytes received', async () => {
  const { payment } = await shop.placeOrder();
  const event = { event: 'order.paid', payload: { payment: { entity: payment }, order: { entity: { id: payment.order_id } } } };
  const raw = `  ${JSON.stringify(event, null, 4)}\r\n\n`;
  const compact = sign(config.razorpayWebhookSecret, JSON.stringify(event));
  assert.equal((await shop.webhook('order.paid', payment, { raw, signature: compact })).statusCode, 400);
  assert.equal((await shop.webhook('order.paid', payment, { raw })).statusCode, 200);
  assert.equal(await status(payment), 'paid');
});

test('a signed body that is not JSON fails without being quoted in the log', async () => {
  shop.logs.length = 0;
  const res = await shop.webhook('x', { order_id: 'x' }, { raw: 'Asha Verma, 9876543210' });
  assert.equal(res.statusCode, 500);
  assert.ok(!shop.logs.join('').includes('Asha'));
});
