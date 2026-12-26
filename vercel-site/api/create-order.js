// POST /api/create-order
// Body: { items: [{ id, qty }], customer: { name, phone, email, address, pincode, city, state, gotra } }
// Creates a Razorpay order for the cart total worked out from the website's own prices.
const { loadCatalog } = require('./_catalog');

const clean = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return res.status(503).json({ error: 'not_configured' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const items = Array.isArray(body && body.items) ? body.items.slice(0, 50) : [];
  const c = (body && body.customer) || {};

  const customer = {
    name: clean(c.name, 80), phone: clean(c.phone, 20).replace(/[^\d+]/g, ''), email: clean(c.email, 100),
    address: clean(c.address, 250), pincode: clean(c.pincode, 10), city: clean(c.city, 60), state: clean(c.state, 60), gotra: clean(c.gotra, 60)
  };
  if (!customer.name || customer.phone.replace(/\D/g, '').length < 10 || !customer.address || !/^\d{6}$/.test(customer.pincode)) {
    return res.status(400).json({ error: 'Please fill name, a 10-digit mobile number, address and a 6-digit pincode.' });
  }

  let catalog;
  try { catalog = loadCatalog(); } catch (e) { return res.status(500).json({ error: 'Could not read product prices.' }); }

  let amount = 0;
  const lines = [];
  for (const it of items) {
    const p = catalog.get(String(it && it.id));
    const qty = Math.max(1, Math.min(20, parseInt(it && it.qty, 10) || 0));
    if (!p) continue;
    amount += p.price * qty;
    // only options the product really has; no choice means the first one
    const variant = p.variants.includes(it.variant) ? it.variant : p.variants[0];
    lines.push(`${p.name}${variant ? ` (${variant})` : ''} x${qty}`);
  }
  if (!lines.length || amount <= 0) return res.status(400).json({ error: 'Your bag is empty or has items that are no longer available.' });

  const receipt = 'SU' + Date.now().toString(36).toUpperCase();
  const notes = {
    name: customer.name, phone: customer.phone, email: customer.email,
    address: `${customer.address}, ${customer.city}, ${customer.state} - ${customer.pincode}`.slice(0, 250),
    gotra: customer.gotra
  };
  // Razorpay allows 15 notes of 256 characters, so a long order spans several
  const joined = lines.join('; ');
  for (let i = 0; i < 10 && i * 250 < joined.length; i++) notes[i ? `items${i}` : 'items'] = joined.slice(i * 250, i * 250 + 250);

  try {
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64') },
      body: JSON.stringify({ amount: amount * 100, currency: 'INR', receipt, notes })
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: (data && data.error && data.error.description) || 'Razorpay could not create the order.' });
    return res.status(200).json({ order_id: data.id, amount: data.amount, currency: data.currency, key_id: keyId, receipt, items: lines });
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach Razorpay. Please try again.' });
  }
};
