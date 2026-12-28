import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { readSiteCatalog } from '../src/import-catalog.js';
import { SITE_DIR, siteFile } from './helpers.js';

const SITE = 'https://www.satvikurja.com/';
const pages = fs.readdirSync(SITE_DIR).filter((f) => f.endsWith('.html'));
const isPublic = (f) => !siteFile(f).includes('name="robots" content="noindex"');
const one = (html, pattern, what) => {
  const found = [...html.matchAll(pattern)];
  assert.equal(found.length, 1, what);
  return found[0][1];
};

test('every public page has its own title, description and address', () => {
  const seen = new Set();
  for (const file of pages.filter(isPublic)) {
    const html = siteFile(file);
    const title = one(html, /<title>([^<]+)<\/title>/g, `${file}: title`);
    const description = one(html, /<meta name="description" content="([^"]+)"/g, `${file}: description`);
    for (const text of [title, description]) {
      assert.ok(!seen.has(text), `${file} repeats "${text}"`);
      seen.add(text);
    }
    if (['product.html', 'category.html'].includes(file)) {
      // One file shows many products: a fixed address would hide all but one.
      assert.doesNotMatch(html, /rel="canonical"/, file);
      assert.match(html, /src="seo\.js"/, file);
    } else {
      const canonical = one(html, /<link rel="canonical" href="([^"]+)"/g, `${file}: canonical`);
      assert.equal(canonical, SITE + (file === 'index.html' ? '' : file));
    }
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) JSON.parse(json);
  }
});

test('the sitemap lists every public page, category and product, and nothing else', () => {
  const listed = [...siteFile('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const { products } = readSiteCatalog();
  const expected = [
    ...pages.filter(isPublic).filter((f) => f !== 'product.html').map((f) => (f === 'index.html' ? '' : f)),
    ...new Set(products.map((p) => `category.html?cat=${p.category}`)),
    ...products.map((p) => `product.html?id=${p.id}`),
  ].map((path) => SITE + path);
  assert.deepEqual(listed.sort(), expected.sort());
});

test('addresses without .html forward to the page', () => {
  const { redirects: [{ source }] } = JSON.parse(siteFile('vercel.json'));
  const names = /\((.+)\)/.exec(source)[1].split('|');
  assert.deepEqual(names.sort(), pages.filter((f) => f !== 'index.html').map((f) => f.replace('.html', '')).sort());
});
