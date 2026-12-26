import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadConfig } from './config.js';
import { allowedContent } from './content-keys.js';
import { createPool, inTransaction, isMain } from './db.js';

const SITE_DIR = path.join(import.meta.dirname, '..', '..', 'vercel-site');

// Runs the site's own data files, the same way vercel-site/api/_catalog.js does.
export function readSiteCatalog(siteDir = SITE_DIR) {
  const store = {};
  const sandbox = {
    window: {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    console,
  };
  vm.createContext(sandbox);
  const run = (file) => vm.runInContext(fs.readFileSync(path.join(siteDir, file), 'utf8'), sandbox, { timeout: 1000 });

  run('site-content.js');
  const published = sandbox.window.SITE_CONTENT;
  // Published admin edits can replace the product list, so apply them first.
  for (const [k, v] of Object.entries(published?.store ?? {})) store[k] = String(v);
  run('products-data.js');

  const { PRODUCTS, REELS, VIDEOS } = sandbox.window;
  return JSON.parse(JSON.stringify({
    products: PRODUCTS,
    reels: REELS,
    videos: VIDEOS,
    siteContent: published ?? null,
  }));
}

const toPaise = (rupees) => Math.round(Number(rupees) * 100);

export async function importCatalog(pool, { replace = false, siteDir } = {}) {
  const { products, reels, videos, siteContent } = readSiteCatalog(siteDir);
  const client = await pool.connect();
  try {
    return await inTransaction(client, async () => {
      // Stops two imports from both seeing an empty catalogue.
      await client.query('LOCK TABLE products IN EXCLUSIVE MODE');
      if (replace) {
        await client.query('DELETE FROM media_items');
        await client.query('DELETE FROM products');
      } else if ((await client.query('SELECT 1 FROM products LIMIT 1')).rowCount) {
        throw new Error('The database already has products, which may include admin edits. Nothing was changed. '
          + 'To delete the catalogue and import it again, run: npm run import -- --replace');
      }

      for (const [position, p] of products.entries()) {
        const { id, name, category, price, mrp, variants = [], ...details } = p;
        await client.query(
          `INSERT INTO products (id, name, category, price_paise, mrp_paise, position, details)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [id, name, category, toPaise(price), toPaise(mrp), position, details],
        );
        for (const [i, variant] of variants.entries()) {
          await client.query(
            'INSERT INTO product_variants (product_id, position, name) VALUES ($1, $2, $3)',
            [id, i, variant],
          );
        }
      }

      const productIds = new Set(products.map((p) => p.id));
      for (const [type, items] of [['reel', reels], ['video', videos]]) {
        for (const [position, item] of items.entries()) {
          const { id, title, productId, ...details } = item;
          const linked = productIds.has(productId) ? productId : null;
          if (productId && !linked) console.warn(`${id}: product "${productId}" does not exist, link left empty.`);
          await client.query(
            `INSERT INTO media_items (id, type, title, product_id, position, details)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [id, type, title, linked, position, details],
          );
        }
      }

      if (siteContent) {
        await client.query(
          'INSERT INTO site_content (version, store) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING',
          [siteContent.version, siteContent.store ?? {}],
        );
        // An untouched draft starts from the published edits.
        await client.query(
          "UPDATE content_draft SET store = $1 WHERE id = 1 AND revision = 0 AND store = '{}'",
          [allowedContent(siteContent.store)],
        );
      }
      return { products: products.length, reels: reels.length, videos: videos.length };
    });
  } finally {
    client.release();
  }
}

if (isMain(import.meta.filename)) {
  let pool;
  try {
    pool = createPool(loadConfig().databaseUrl);
    const n = await importCatalog(pool, { replace: process.argv.includes('--replace') });
    console.log(`Imported ${n.products} products, ${n.reels} reels, ${n.videos} videos.`);
  } catch (err) {
    console.error(`Import failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
