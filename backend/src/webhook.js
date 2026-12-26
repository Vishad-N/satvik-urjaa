import { createHash } from 'node:crypto';
import { withTransaction } from './db.js';
import { asObject } from './input.js';
import { lockOrder, markPaid, setStatus, upsertPayment } from './payments.js';
import { signatureMatches } from './razorpay.js';

function parseEvent(raw) {
  try {
    return asObject(JSON.parse(raw.toString('utf8')));
  } catch {
    // the parser's own message quotes the body, which holds buyer details
    throw new Error('webhook body is not JSON');
  }
}

const isPayment = (p) => Boolean(p?.id && p.order_id && Number.isInteger(p.amount) && p.status);

const clearRefundRequest = (client, paymentId) =>
  client.query('UPDATE payments SET refund_requested_at = NULL WHERE razorpay_payment_id = $1', [paymentId]);

async function refund(client, payment, log) {
  const order = await lockOrder(client, payment.order_id);
  if (!order) return log.warn({ payment: payment.id }, 'refund for an order that is not in the database');
  await upsertPayment(client, order.id, payment);
  await clearRefundRequest(client, payment.id);
  // Fully refunded only when no money taken for this order is still held.
  const { rows: [{ full }] } = await client.query(
    `SELECT coalesce(bool_and(refunded_paise >= amount_paise), false) AS full
       FROM payments WHERE order_id = $1 AND status IN ('captured', 'refunded')`,
    [order.id],
  );
  if (full && order.status !== 'refunded') await setStatus(client, order, 'refunded', 'webhook');
}

async function handle(client, event, config, log) {
  const payment = event.payload?.payment?.entity;
  if (event.event === 'order.paid') {
    const orderId = event.payload?.order?.entity?.id;
    if (!orderId || !isPayment(payment)) return log.warn('order.paid without the expected fields');
    const result = await markPaid(client, { razorpayOrderId: orderId, payment, actor: 'webhook', config, log });
    if (result === 'unknown') log.warn({ payment: payment.id }, 'paid order that is not in the database');
  } else if (event.event === 'refund.processed') {
    if (!isPayment(payment)) return log.warn('refund.processed without the expected fields');
    await refund(client, payment, log);
  } else if (event.event === 'refund.failed') {
    const paymentId = event.payload?.refund?.entity?.payment_id;
    if (!paymentId) return log.warn('refund.failed without the expected fields');
    await clearRefundRequest(client, String(paymentId));
    log.warn({ payment: paymentId }, 'refund failed at Razorpay');
  } else {
    log.info({ event: event.event }, 'webhook event ignored');
  }
}

export function webhookRoutes(app, { pool, config }) {
  // The signature covers the exact bytes, so this scope keeps the body unparsed.
  app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'buffer' }, (request, body, done) => done(null, body));

    scope.post('/api/v1/webhooks/razorpay', async (request, reply) => {
      const secret = config.razorpayWebhookSecret;
      if (!secret) return reply.code(503).send({ error: 'not_configured' });
      const raw = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
      if (!signatureMatches(secret, raw, String(request.headers['x-razorpay-signature'] || ''))) {
        return reply.code(400).send({ ok: false });
      }
      const eventId = String(request.headers['x-razorpay-event-id'] || createHash('sha256').update(raw).digest('hex'));

      await withTransaction(pool, async (client) => {
        // Give up well inside Razorpay's time limit; it will send the event again.
        await client.query("SET LOCAL statement_timeout = '4s'");
        const event = parseEvent(raw);
        const { rowCount } = await client.query(
          'INSERT INTO webhook_events (event_id, type) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING',
          [eventId, String(event.event || '')],
        );
        if (rowCount) await handle(client, event, config, request.log);
      });
      return { ok: true };
    });
  });
}
