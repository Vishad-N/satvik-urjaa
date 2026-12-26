// Reads the same product list and prices the website shows (products-data.js,
// plus any admin changes published through site-content.js), so the amount
// is always worked out on the server and cannot be changed in the browser.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let cached = null;

function loadCatalog() {
  if (cached) return cached;
  const root = process.cwd();
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const store = {};
  const sandbox = {
    window: {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    document: { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; } },
    console
  };
  vm.createContext(sandbox);
  try {
    vm.runInContext(read('site-content.js'), sandbox, { timeout: 1000 });
    const pub = sandbox.window.SITE_CONTENT;
    if (pub && pub.store) Object.entries(pub.store).forEach(([k, v]) => { store[k] = String(v); });
  } catch (e) { /* no published admin changes */ }
  vm.runInContext(read('products-data.js'), sandbox, { timeout: 1000 });
  const list = Array.isArray(sandbox.window.PRODUCTS) ? sandbox.window.PRODUCTS : [];
  cached = new Map(list.filter((p) => p && p.id && Number(p.price) > 0).map((p) => [String(p.id), { name: String(p.name || p.id), price: Math.round(Number(p.price)), variants: Array.isArray(p.variants) ? p.variants.map(String) : [] }]));
  return cached;
}

module.exports = { loadCatalog };
