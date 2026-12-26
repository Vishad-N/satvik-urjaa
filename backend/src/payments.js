import { queueBuyerEmail } from './buyer-email.js';
import { orderEmail, queueEmail } from './email.js';
import { isEmail } from './input.js';

export async function lockOrder(client, razorpayOrderId) {
  const { rows: [order] } = await client.query(
    'SELECT * FROM orders WHERE razorpay_order_id = $1 FOR UPDATE',
    [razorpayOrderId],
  );
  return order;
}

// A refunded payment stays refunded and the refunded amount never goes down,
// because Razorpay may deliver events out of order.
export async function upsertPayment(client, orderId, payment) {
  await client.query(
    `INSERT INTO payments (razorpay_payment_id, order_id, amount_paise, refunded_paise, method, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (razorpay_payment_id) DO UPDATE SET
       amount_paise = excluded.amount_paise,
       refunded_paise = greatest(payments.refunded_paise, excluded.refunded_paise),
       method = coalesce(excluded.method, payments.method),
       status = CASE WHEN payments.status = 'refunded' THEN payments.status ELSE excluded.status END,
       updated_at = now()`,
    [payment.id, orderId, payment.amount, payment.amount_refunded ?? 0, payment.method ?? null, payment.status],
  );
}

export async function setStatus(client, order, status, actor) {
  await client.query(
    `UPDATE orders SET status = $2, updated_at = now(),
            paid_at = CASE WHEN $2 = 'paid' THEN coalesce(paid_at, now()) ELSE paid_at END
      WHERE id = $1`,
    [order.id, status],
  );
  await client.query(
    'INSERT INTO order_events (order_id, old_status, new_status, actor) VALUES ($1, $2, $3, $4)',
    [order.id, order.status, status, actor],
  );
}

// Must run inside a transaction. `payment` is a Razorpay payment entity.
// Checkout verification and the webhook can both get here for one payment; the
// row lock and the 'created' check give one event and one email of each kind.
export async function markPaid(client, { razorpayOrderId, payment, actor, config, log }) {
  const order = await lockOrder(client, razorpayOrderId);
  if (!order) return 'unknown';
  await upsertPayment(client, order.id, payment);
  if (payment.amount !== order.amount_paise || payment.currency !== 'INR') {
    log.error({ order: order.receipt, payment: payment.id }, 'payment amount or currency does not match the order; not marked paid');
    return 'mismatch';
  }
  if (order.status !== 'created') return 'unchanged';

  await setStatus(client, order, 'paid', actor);
  const { rows: items } = await client.query(
    'SELECT name, variant, qty FROM order_items WHERE order_id = $1 ORDER BY position',
    [order.id],
  );
  await queueEmail(client, {
    dedupeKey: `order-${order.id}-paid`,
    replyTo: isEmail(order.email) ? order.email : null,
    ...orderEmail(order, items),
  });
  await queueBuyerEmail(client, 'paid', order, { config, log, items });
  return 'paid';
}
