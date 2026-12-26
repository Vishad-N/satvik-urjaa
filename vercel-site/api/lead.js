// POST /api/lead
// Body: { type: 'consultation' | 'newsletter' | 'kundli' | 'photos', ...the form's fields }
const { configured, sendMail } = require('./_mail');

const TYPES = { consultation: 'Consultation request', newsletter: 'Newsletter signup', kundli: 'Kundli finder visitor', photos: 'Photo/video request' };
const FIELDS = { name: 'Name', phone: 'Phone', email: 'Email', birth: 'Birth details', focus: 'Focus', product: 'Product' };
const clean = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 200);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};

  const type = Object.prototype.hasOwnProperty.call(TYPES, b.type) ? b.type : '';
  const email = clean(b.email);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPhone = clean(b.phone).replace(/\D/g, '').length >= 10;
  if (!type || (type === 'newsletter' ? !validEmail : !validPhone)) {
    return res.status(400).json({ error: type === 'newsletter' ? 'Please check your email address.' : 'Please enter a 10-digit mobile number.' });
  }
  if (!configured()) return res.status(503).json({ error: 'not_configured' });

  try {
    await sendMail({
      subject: `${TYPES[type]}: ${clean(b.name) || clean(b.product) || email}`.slice(0, 150),
      replyTo: validEmail ? email : undefined,
      text: Object.entries(FIELDS).filter(([k]) => clean(b[k])).map(([k, label]) => `${label}: ${clean(b[k])}`).join('\n')
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('lead email failed', type, e.message);
    return res.status(502).json({ error: 'Could not send right now.' });
  }
};
