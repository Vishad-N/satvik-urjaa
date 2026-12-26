import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { lockList, newId, readUpdatedAt, reorder } from './catalog-items.js';
import { readDetails } from './details.js';
import { audit, conflict, flag, invalid, line, notFound } from './http.js';

const bodyLimit = 256 * 1024;

const SELECT = `
SELECT id, name, category, price_paise, mrp_paise, active, updated_at::text AS updated_at, details,
       (SELECT coalesce(json_agg(json_build_object('name', v.name, 'active', v.active) ORDER BY v.position), '[]')
          FROM product_variants v WHERE v.product_id = p.id) AS variants
  FROM products p`;

const toProduct = ({ price_paise, mrp_paise, ...p }) => ({ ...p, price: price_paise / 100, mrp: mrp_paise / 100 });

const findProduct = async (db, id) => toProduct((await db.query(`${SELECT} WHERE id = $1`, [id])).rows[0]);

function paise(value, label) {
  const result = Math.round(value * 100);
  if (typeof value !== 'number' || !(result >= 1) || value > 1_000_000 || Math.abs(value * 100 - result) > 1e-6) {
    throw invalid(`${label} must be more than 0, at most 10,00,000, with no more than 2 decimals.`);
  }
  return result;
}

function readVariants(variants) {
  if (!Array.isArray(variants) || variants.length > 30) throw invalid('There can be at most 30 options.');
  const read = variants.map(asObject).map((v) => ({
    name: line(v.name, 'Option name', 120, { required: true }),
    active: flag(v.active, 'Option active'),
  }));
  if (new Set(read.map((v) => v.name)).size !== read.length) throw invalid('Two options have the same name.');
  return read;
}

const readProduct = (body) => ({
  name: line(body.name, 'Name', 200, { required: true }),
  category: line(body.category, 'Category', 40, { required: true }),
  price: paise(body.price, 'Price'),
  mrp: paise(body.mrp, 'MRP'),
  active: flag(body.active, 'Active'),
  details: readDetails('product', body.details),
  variants: readVariants(body.variants),
});

async function saveVariants(client, id, variants) {
  await client.query('DELETE FROM product_variants WHERE product_id = $1', [id]);
  for (const [position, v] of variants.entries()) {
    await client.query(
      'INSERT INTO product_variants (product_id, position, name, active) VALUES ($1, $2, $3, $4)',
      [id, position, v.name, v.active],
    );
  }
}

export function productRoutes(scope, { pool }) {
  scope.get('/products', async () => {
    const { rows } = await pool.query(`${SELECT} ORDER BY position, id`);
    return { products: rows.map(toProduct) };
  });

  scope.post('/products', { bodyLimit }, async (request) => {
    const p = readProduct({ active: true, details: {}, variants: [], ...asObject(request.body) });
    const id = newId(p.name, 'product');
    return withTransaction(pool, async (client) => {
      await lockList(client, 'products');
      await client.query(
        `INSERT INTO products (id, name, category, price_paise, mrp_paise, active, details, position)
         SELECT $1, $2, $3, $4, $5, $6, $7, coalesce(min(position), 0) - 1 FROM products`,
        [id, p.name, p.category, p.price, p.mrp, p.active, p.details],
      );
      await saveVariants(client, id, p.variants);
      await audit(client, request.admin.id, 'product_added', id);
      return { product: await findProduct(client, id) };
    });
  });

  scope.put('/products/order', async (request) => {
    await withTransaction(pool, async (client) => {
      await reorder(client, 'products', asObject(request.body).ids);
      await audit(client, request.admin.id, 'products_reordered');
    });
    return { ok: true };
  });

  scope.put('/products/:id', { bodyLimit }, async (request) => {
    const { id } = request.params;
    const readAt = readUpdatedAt(request.body);
    const p = readProduct(asObject(request.body));
    return withTransaction(pool, async (client) => {
      const { rows: [found] } = await client.query(
        'SELECT updated_at::text AS updated_at FROM products WHERE id = $1 FOR UPDATE', [id],
      );
      if (!found) throw notFound();
      if (found.updated_at !== readAt) throw conflict();
      await client.query(
        `UPDATE products SET name = $2, category = $3, price_paise = $4, mrp_paise = $5, active = $6, details = $7,
                updated_at = clock_timestamp()
          WHERE id = $1`,
        [id, p.name, p.category, p.price, p.mrp, p.active, p.details],
      );
      await saveVariants(client, id, p.variants);
      await audit(client, request.admin.id, 'product_changed', id);
      return { product: await findProduct(client, id) };
    });
  });
}
