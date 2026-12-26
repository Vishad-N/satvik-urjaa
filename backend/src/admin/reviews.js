import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { audit, idParam, notFound, oneOf } from './http.js';
import { readBefore } from './orders.js';

const STATUSES = ['pending', 'approved', 'rejected'];
const PAGE = 50;

const SELECT = `
SELECT r.id, r.product_id, p.name AS product_name, r.author, r.city, r.rating, r.title, r.body, r.status,
       r.order_id IS NOT NULL AS verified, r.created_at, r.decided_at
  FROM reviews r LEFT JOIN products p ON p.id = r.product_id`;

const toReview = (r) => ({ ...r, id: Number(r.id) });

export function reviewAdminRoutes(scope, { pool }) {
  const staff = { config: { staff: true } };

  scope.get('/reviews', staff, async (request) => {
    const { status, before } = request.query;
    const { rows } = await pool.query(
      `${SELECT} WHERE ($1::text IS NULL OR r.status = $1) AND ($2::bigint IS NULL OR r.id < $2)
        ORDER BY r.id DESC LIMIT ${PAGE + 1}`,
      [status ? oneOf(status, STATUSES, 'Status') : null, readBefore(before)],
    );
    const reviews = rows.slice(0, PAGE).map(toReview);
    return { reviews, next: rows.length > PAGE ? reviews.at(-1).id : null };
  });

  scope.patch('/reviews/:id', staff, async (request) => {
    const id = idParam(request);
    const status = oneOf(asObject(request.body).status, STATUSES, 'Status');
    return withTransaction(pool, async (client) => {
      const { rowCount } = await client.query('UPDATE reviews SET status = $2, decided_at = now() WHERE id = $1', [id, status]);
      if (!rowCount) throw notFound();
      await audit(client, request.admin.id, `review_${status}`, `review:${id}`);
      const { rows: [review] } = await client.query(`${SELECT} WHERE r.id = $1`, [id]);
      return { review: toReview(review) };
    });
  });

  scope.delete('/reviews/:id', async (request) => {
    const id = idParam(request);
    await withTransaction(pool, async (client) => {
      const { rowCount } = await client.query('DELETE FROM reviews WHERE id = $1', [id]);
      if (!rowCount) throw notFound();
      await audit(client, request.admin.id, 'review_deleted', `review:${id}`);
    });
    return { ok: true };
  });
}
