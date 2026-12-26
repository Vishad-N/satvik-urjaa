import { MAX_ATTEMPTS } from '../email-worker.js';

const QUERY = `
WITH recent AS (SELECT id, status FROM orders WHERE paid_at >= now() - interval '30 days')
SELECT
  (SELECT coalesce(json_object_agg(status, n), '{}')
     FROM (SELECT status, count(*) AS n FROM orders GROUP BY status) s) AS orders,
  (SELECT count(*)::int FROM recent WHERE status <> 'refunded') AS paid_orders_30d,
  (SELECT coalesce(sum(p.amount_paise - p.refunded_paise), 0)::float8 / 100
     FROM payments p JOIN recent r ON r.id = p.order_id
    WHERE p.status IN ('captured', 'refunded')) AS revenue_30d,
  (SELECT count(*)::int FROM leads WHERE status = 'new') AS new_leads,
  (SELECT count(*)::int FROM reviews WHERE status = 'pending') AS pending_reviews,
  (SELECT count(*)::int FROM products WHERE active) AS products,
  (SELECT count(*)::int FROM media_items WHERE active AND type = 'reel') AS reels,
  (SELECT count(*)::int FROM media_items WHERE active AND type = 'video') AS videos,
  (SELECT count(*)::int FROM email_queue WHERE sent_at IS NULL AND attempts < ${MAX_ATTEMPTS}) AS unsent_emails,
  (SELECT count(*)::int FROM email_queue WHERE sent_at IS NULL AND attempts >= ${MAX_ATTEMPTS}) AS failed_emails`;

export function summaryRoutes(scope, { pool }) {
  scope.get('/summary', { config: { staff: true } }, async () => (await pool.query(QUERY)).rows[0]);
}
