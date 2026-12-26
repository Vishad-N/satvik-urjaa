import { withTransaction } from './db.js';
import { queueEmail } from './email.js';
import { asObject, clean, isEmail } from './input.js';

const TYPES = { consultation: 'Consultation request', newsletter: 'Newsletter signup', kundli: 'Kundli finder visitor', photos: 'Photo/video request' };
const FIELDS = { name: 'Name', phone: 'Phone', email: 'Email', birth: 'Birth details', focus: 'Focus', product: 'Product' };

export function leadRoutes(app, { pool }) {
  app.post('/api/v1/leads', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const b = asObject(request.body);
    const type = Object.hasOwn(TYPES, b.type) ? b.type : '';
    const lead = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, clean(b[k])]));
    const validEmail = isEmail(lead.email);
    const validPhone = lead.phone.replace(/\D/g, '').length >= 10;
    if (!type || (type === 'newsletter' ? !validEmail : !validPhone)) {
      return reply.code(400).send({ error: type === 'newsletter' ? 'Please check your email address.' : 'Please enter a 10-digit mobile number.' });
    }

    await withTransaction(pool, async (client) => {
      const { rows: [{ id }] } = await client.query(
        'INSERT INTO leads (type, name, phone, email, birth, focus, product) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
        [type, ...Object.keys(FIELDS).map((k) => lead[k] || null)],
      );
      await queueEmail(client, {
        dedupeKey: `lead-${id}`,
        replyTo: validEmail ? lead.email : null,
        subject: `${TYPES[type]}: ${lead.name || lead.product || lead.email}`.slice(0, 150),
        body: Object.entries(FIELDS).filter(([k]) => lead[k]).map(([k, label]) => `${label}: ${lead[k]}`).join('\n'),
      });
    });
    return { ok: true };
  });
}
