import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { audit, conflict, HttpError, idParam, invalid, notFound } from './http.js';

// A timeout (408) says nothing about whether Razorpay acted.
const isRejection = (status) => status >= 400 && status < 500 && status !== 408;

export function refundRoute(scope, { pool, config, razorpay }) {
  scope.post('/orders/:id/refund', async (request, reply) => {
    if (!config.razorpayKeyId || !config.razorpayKeySecret) throw new HttpError(503, 'Razorpay is not set up.');
    const id = idParam(request);
    const { amount } = asObject(request.body);
    if (!Number.isFinite(amount) || amount <= 0) throw invalid('The amount to refund is needed.');

    // The mark is committed before Razorpay is called, so a second click is refused.
    const payment = await withTransaction(pool, async (client) => {
      const order = await client.query('SELECT 1 FROM orders WHERE id = $1 FOR UPDATE', [id]);
      if (!order.rowCount) throw notFound();
      const { rows } = await client.query(
        "SELECT * FROM payments WHERE order_id = $1 AND status = 'captured' FOR UPDATE", [id],
      );
      if (!rows.length) throw conflict('This order has no payment that can be refunded.');
      if (rows.length > 1) throw conflict('This order has more than one payment. Please refund it in the Razorpay dashboard.');
      const [found] = rows;
      const paise = found.amount_paise - found.refunded_paise;
      if (paise <= 0) throw conflict('This order has no payment that can be refunded.');
      if (found.refund_requested_at) throw conflict('A refund has already been asked for.');
      if (Math.round(amount * 100) !== paise) throw conflict('The amount to refund has changed. Please reload and check it.');
      await client.query('UPDATE payments SET refund_requested_at = now() WHERE razorpay_payment_id = $1', [found.razorpay_payment_id]);
      await audit(client, request.admin.id, 'refund_requested', `order:${id}`);
      return { id: found.razorpay_payment_id, paise };
    });

    try {
      await razorpay.refundPayment(payment.id, payment.paise);
    } catch (err) {
      request.log.error({ payment: payment.id, status: err.status, reason: err.message }, 'refund request failed');
      if (!isRejection(err.status)) {
        reply.code(202);
        return {
          pending: true,
          error: 'Razorpay did not confirm the refund. Check the Razorpay dashboard before doing anything else.',
        };
      }
      await withTransaction(pool, async (client) => {
        await client.query('UPDATE payments SET refund_requested_at = NULL WHERE razorpay_payment_id = $1', [payment.id]);
        await audit(client, request.admin.id, 'refund_rejected', `order:${id}`);
      });
      throw new HttpError(502, `Razorpay refused the refund, so nothing was refunded. It said: ${err.message}`);
    }
    return { ok: true };
  });
}
