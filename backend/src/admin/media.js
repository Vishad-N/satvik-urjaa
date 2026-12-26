import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { lockList, newId, readUpdatedAt, reorder } from './catalog-items.js';
import { readDetails } from './details.js';
import { audit, conflict, flag, invalid, line, notFound, oneOf } from './http.js';

const TYPES = ['reel', 'video'];
const bodyLimit = 256 * 1024;

const SELECT = `
SELECT id, type, title, product_id AS "productId", active, updated_at::text AS updated_at, details FROM media_items`;

const findItem = async (db, id) => (await db.query(`${SELECT} WHERE id = $1`, [id])).rows[0];

async function readItem(client, type, body) {
  const item = {
    title: line(body.title, 'Title', 200, { required: true }),
    productId: line(body.productId, 'Product', 200) || null,
    active: flag(body.active, 'Active'),
    details: readDetails(type, body.details),
  };
  if (item.productId && !(await client.query('SELECT 1 FROM products WHERE id = $1', [item.productId])).rowCount) {
    throw invalid('That product does not exist.');
  }
  return item;
}

export function mediaRoutes(scope, { pool }) {
  scope.get('/media', async () => ({ media: (await pool.query(`${SELECT} ORDER BY type, position, id`)).rows }));

  scope.post('/media', { bodyLimit }, async (request) => {
    const body = { active: true, details: {}, ...asObject(request.body) };
    const type = oneOf(body.type, TYPES, 'Type');
    return withTransaction(pool, async (client) => {
      await lockList(client, 'media_items');
      const m = await readItem(client, type, body);
      const id = newId(m.title, type);
      await client.query(
        `INSERT INTO media_items (id, type, title, product_id, active, details, position)
         SELECT $1, $2, $3, $4, $5, $6, coalesce(min(position), 0) - 1 FROM media_items WHERE type = $2`,
        [id, type, m.title, m.productId, m.active, m.details],
      );
      await audit(client, request.admin.id, 'media_added', id);
      return { item: await findItem(client, id) };
    });
  });

  scope.put('/media/order', async (request) => {
    const { type, ids } = asObject(request.body);
    oneOf(type, TYPES, 'Type');
    await withTransaction(pool, async (client) => {
      await reorder(client, 'media_items', ids, type);
      await audit(client, request.admin.id, 'media_reordered', type);
    });
    return { ok: true };
  });

  scope.put('/media/:id', { bodyLimit }, async (request) => {
    const { id } = request.params;
    const readAt = readUpdatedAt(request.body);
    const body = asObject(request.body);
    return withTransaction(pool, async (client) => {
      const { rows: [found] } = await client.query(
        'SELECT type, updated_at::text AS updated_at FROM media_items WHERE id = $1 FOR UPDATE', [id],
      );
      if (!found) throw notFound();
      if (body.type !== undefined && body.type !== found.type) throw invalid('The type cannot be changed.');
      if (found.updated_at !== readAt) throw conflict();
      const m = await readItem(client, found.type, body);
      await client.query(
        `UPDATE media_items SET title = $2, product_id = $3, active = $4, details = $5, updated_at = clock_timestamp()
          WHERE id = $1`,
        [id, m.title, m.productId, m.active, m.details],
      );
      await audit(client, request.admin.id, 'media_changed', id);
      return { item: await findItem(client, id) };
    });
  });
}
