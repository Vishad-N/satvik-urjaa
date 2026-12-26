// POST /api/razorpay-webhook  (Razorpay Dashboard > Webhooks, event: order.paid)
// Emails the order even if the buyer closes the page right after paying.
// The request body is only used for the order id; the order is re-read from Razorpay.
const { notifyOrder } = require('./_order-mail');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const orderId = String((b && b.payload && b.payload.order && b.payload.order.entity && b.payload.order.entity.id) || '');
  if (!/^order_[A-Za-z0-9]+$/.test(orderId)) return res.status(400).json({ ok: false });
  try {
    await notifyOrder(orderId);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('order email failed', orderId, e.message);
    return res.status(500).json({ ok: false }); // Razorpay retries
  }
};
