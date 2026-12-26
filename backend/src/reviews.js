import { HttpError, invalid, line } from './admin/http.js';
import { errorHandler } from './errors.js';
import { asObject, isUuid } from './input.js';

const PAGE = 10;
const CACHE = 'public, max-age=60';
const COLUMNS = 'r.id, r.author, r.city, r.rating, r.title, r.body, r.order_id IS NOT NULL AS verified, r.created_at AS date';

const toReview = (r) => ({ ...r, id: Number(r.id) });
// PostgreSQL refuses a NUL in a text value.
const productKey = (request) => request.params.id.replaceAll('\0', '');

// Like line(), but the line breaks stay.
function paragraphs(value, label, max) {
  if (value != null && typeof value !== 'string') throw invalid(`${label} must be text.`);
  const text = (value ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]+/g, ' ').trim().toWellFormed();
  if (!text) throw invalid(`${label} is needed.`);
  if (text.length > max) throw invalid(`${label} can be at most ${max} characters.`);
  return text;
}

function readReview(body) {
  const review = {
    author: line(body.author, 'Name', 60, { required: true }),
    city: line(body.city, 'City', 60),
    rating: body.rating,
    title: line(body.title, 'Headline', 120, { required: true }),
    body: paragraphs(body.body, 'Review', 2000),
  };
  if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) throw invalid('Please choose 1 to 5 stars.');
  return review;
}

// The id of the delivered order behind a tracking token, if it holds the product.
async function deliveredOrder(pool, token, productId) {
  const { rows: [order] } = isUuid(token) ? await pool.query(
    `SELECT id FROM orders o WHERE track_token = $1 AND status = 'delivered'
        AND EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id AND i.product_id = $2)`,
    [token, productId],
  ) : { rows: [] };
  if (!order) throw invalid('This link cannot verify a purchase of this product. A verified review needs a delivered order that contains it.');
  return order.id;
}

function routes(app, pool) {
  app.get('/api/v1/products/:id/reviews', async (request, reply) => {
    const { before } = request.query;
    if (before !== undefined && !/^\d{1,15}$/.test(before)) throw invalid('That page does not exist.');
    const id = productKey(request);
    const [page, totals] = await Promise.all([
      pool.query(
        `SELECT ${COLUMNS} FROM reviews r
          WHERE r.product_id = $1 AND r.status = 'approved' AND ($2::bigint IS NULL OR r.id < $2)
          ORDER BY r.id DESC LIMIT ${PAGE + 1}`,
        [id, before ?? null],
      ),
      pool.query(
        `SELECT count(*)::int AS count, round(avg(rating), 1)::float8 AS average
           FROM reviews WHERE product_id = $1 AND status = 'approved'`,
        [id],
      ),
    ]);
    const reviews = page.rows.slice(0, PAGE).map(toReview);
    reply.header('cache-control', CACHE);
    return { reviews, next: page.rows.length > PAGE ? reviews.at(-1).id : null, ...totals.rows[0] };
  });

  app.get('/api/v1/reviews', async (request, reply) => {
    const { rows } = await pool.query(
      `SELECT ${COLUMNS}, p.id AS product_id, p.name AS product_name
         FROM reviews r JOIN products p ON p.id = r.product_id AND p.active
        WHERE r.status = 'approved' ORDER BY r.id DESC LIMIT 3`,
    );
    reply.header('cache-control', CACHE);
    return { reviews: rows.map(toReview) };
  });

  app.post('/api/v1/products/:id/reviews', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } }, async (request) => {
    const body = asObject(request.body);
    // A field people never see. Whatever fills it is told all went well.
    if (body.website) return { ok: true };
    const id = productKey(request);
    const { rowCount } = await pool.query('SELECT 1 FROM products WHERE id = $1 AND active', [id]);
    if (!rowCount) throw new HttpError(404, 'This product is not available.');
    const review = readReview(body);
    const token = body.order_token;
    const orderId = token == null || token === '' ? null : await deliveredOrder(pool, token, id);
    const saved = await pool.query(
      `INSERT INTO reviews (product_id, author, city, rating, title, body, order_id) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (order_id, product_id) WHERE order_id IS NOT NULL DO NOTHING`,
      [id, review.author, review.city, review.rating, review.title, review.body, orderId],
    );
    if (!saved.rowCount) throw new HttpError(409, 'You have already reviewed this product for this order.');
    return { ok: true };
  });
}

// In its own scope so its refusals keep their status and message.
export function reviewRoutes(app, { pool }) {
  app.register(async (scope) => {
    scope.setErrorHandler((err, request, reply) => {
      if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
      return errorHandler(err, request, reply);
    });
    routes(scope, pool);
  });
}
