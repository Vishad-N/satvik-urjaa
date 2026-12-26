import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { audit, idParam, invalid, notFound, oneOf } from './http.js';
import { readBefore } from './orders.js';

const STATUSES = ['new', 'contacted'];
const TYPES = ['consultation', 'newsletter', 'kundli', 'photos'];
const PAGE = 50;

const toLead = (r) => ({ ...r, id: Number(r.id) });

export function leadAdminRoutes(scope, { pool }) {
  const staff = { config: { staff: true } };

  scope.get('/leads', staff, async (request) => {
    const { status, type, before } = request.query;
    const { rows } = await pool.query(
      `SELECT * FROM leads
        WHERE ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR type = $2) AND ($3::bigint IS NULL OR id < $3)
        ORDER BY id DESC LIMIT ${PAGE + 1}`,
      [status ? oneOf(status, STATUSES, 'Status') : null, type ? oneOf(type, TYPES, 'Type') : null, readBefore(before)],
    );
    const leads = rows.slice(0, PAGE).map(toLead);
    return { leads, next: rows.length > PAGE ? leads.at(-1).id : null };
  });

  scope.patch('/leads/:id', staff, async (request) => {
    const id = idParam(request);
    const { status, notes } = asObject(request.body);
    if (status !== undefined) oneOf(status, STATUSES, 'Status');
    if (notes !== undefined && (typeof notes !== 'string' || notes.length > 5000)) {
      throw invalid('Notes can be at most 5000 characters.');
    }
    return withTransaction(pool, async (client) => {
      const { rows: [lead] } = await client.query(
        'UPDATE leads SET status = coalesce($2, status), notes = coalesce($3, notes) WHERE id = $1 RETURNING *',
        [id, status ?? null, notes?.replaceAll('\0', '').toWellFormed() ?? null],
      );
      if (!lead) throw notFound();
      await audit(client, request.admin.id, 'lead_changed', `lead:${id}`);
      return { lead: toLead(lead) };
    });
  });

  scope.delete('/leads/:id', async (request) => {
    const id = idParam(request);
    await withTransaction(pool, async (client) => {
      const { rowCount } = await client.query('DELETE FROM leads WHERE id = $1', [id]);
      if (!rowCount) throw notFound();
      // The notification email holds the same personal data.
      await client.query('DELETE FROM email_queue WHERE dedupe_key = $1', [`lead-${id}`]);
      await audit(client, request.admin.id, 'lead_deleted', `lead:${id}`);
    });
    return { ok: true };
  });
}
