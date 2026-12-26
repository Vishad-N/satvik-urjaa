// Emails one paid order. Everything is read back from Razorpay, so nothing sent
// by a browser can fake an order.
const { configured, sendMail } = require('./_mail');

async function notifyOrder(orderId) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || !configured()) throw new Error('not_configured');

  const r = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64') }
  });
  if (!r.ok) throw new Error(`Razorpay replied ${r.status}`);
  const order = await r.json();
  if (order.status !== 'paid') return false;

  const n = order.notes || {};
  const items = Object.keys(n).filter((k) => /^items\d*$/.test(k))
    .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
    .map((k) => n[k]).join('');

  await sendMail({
    key: `order-${order.id}`,
    replyTo: n.email || undefined,
    subject: `New paid order ${order.receipt} - Rs ${order.amount / 100}`,
    text: [
      `Order: ${order.receipt} (${order.id})`,
      `Paid: Rs ${order.amount / 100}`,
      '',
      ...items.split('; ').map((line) => `- ${line}`),
      '',
      `Name: ${n.name || ''}`,
      `Phone: ${n.phone || ''}`,
      `Email: ${n.email || ''}`,
      `Address: ${n.address || ''}`,
      `Gotra: ${n.gotra || ''}`
    ].join('\n')
  });
  return true;
}

module.exports = { notifyOrder };
