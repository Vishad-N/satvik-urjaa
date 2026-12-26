// POST /api/verify-payment
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Confirms the payment really came from Razorpay for this order.
const crypto = require('crypto');
const { notifyOrder } = require('./_order-mail');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(503).json({ error: 'not_configured' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const orderId = String((b && b.razorpay_order_id) || '');
  const paymentId = String((b && b.razorpay_payment_id) || '');
  const signature = String((b && b.razorpay_signature) || '');
  if (!orderId || !paymentId || !/^[a-f0-9]{64}$/i.test(signature)) return res.status(400).json({ ok: false });

  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const ok = crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  // a failed email must not tell the buyer the payment failed; the webhook retries it
  if (ok) await notifyOrder(orderId).catch((e) => console.error('order email failed', orderId, e.message));
  return res.status(ok ? 200 : 400).json({ ok, payment_id: ok ? paymentId : undefined });
};
