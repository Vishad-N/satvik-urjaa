// One statement, so the whole catalogue comes from the same moment.
const QUERY = `
SELECT
  (SELECT coalesce(json_agg(p ORDER BY p.position, p.id), '[]')
     FROM (SELECT id, name, category, price_paise, mrp_paise, position, details,
                  ARRAY(SELECT v.name FROM product_variants v
                         WHERE v.product_id = products.id AND v.active
                         ORDER BY v.position) AS variants
             FROM products WHERE active) p) AS products,
  (SELECT coalesce(json_agg(m ORDER BY m.position, m.id), '[]')
     FROM media_items m WHERE m.active) AS media,
  (SELECT json_build_object('version', version, 'store', store)
     FROM site_content ORDER BY version DESC LIMIT 1) AS site_content`;

const toProduct = (r) => ({
  ...r.details,
  id: r.id,
  name: r.name,
  category: r.category,
  price: r.price_paise / 100,
  mrp: r.mrp_paise / 100,
  variants: r.variants,
});

const toMedia = (r) => ({
  ...r.details,
  id: r.id,
  title: r.title,
  ...(r.product_id && { productId: r.product_id }),
});

// Keeps the data from ending a <script> tag or breaking a JavaScript line.
const toSafeJson = (value) =>
  JSON.stringify(value).replace(/[<\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// Pages wait for this script, so a stuck database must fail fast: the site then
// falls back to its own files.
export async function catalogScript(pool) {
  const { rows: [row] } = await pool.query({ text: QUERY, query_timeout: 3000 });
  const catalog = {
    products: row.products.map(toProduct),
    reels: row.media.filter((m) => m.type === 'reel').map(toMedia),
    videos: row.media.filter((m) => m.type === 'video').map(toMedia),
    siteContent: row.site_content,
  };
  return `window.CATALOG = ${toSafeJson(catalog)};\n`;
}
