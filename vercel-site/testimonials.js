/* Home page: the newest approved reviews take the place of the sample cards. */
(async function () {
  const section = document.querySelector('.testimonials-section');
  if (!window.CATALOG || !section) return;
  let reviews = [];
  try {
    const r = await fetch('/api/v1/reviews');
    if (r.ok) reviews = (await r.json()).reviews;
  } catch (e) {}
  if (!reviews.length) return; // the labelled samples stay

  // Review text comes from strangers, so it only ever goes in as textContent.
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const grid = section.querySelector('.testimonials-grid');
  grid.setAttribute('data-kx-ui', '');
  grid.replaceChildren(...reviews.map((r) => {
    const card = el('article', 'testi-card');
    const text = el('p', '', `"${r.body}"`);
    text.style.cssText = 'overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:6;overflow-wrap:anywhere';
    const author = el('span', 'testi-author', `${[r.author, r.city, r.verified && '✓ Verified buyer'].filter(Boolean).join(' • ')} • `);
    const link = el('a', '', r.product_name);
    link.href = `product.html?id=${encodeURIComponent(r.product_id)}`;
    link.style.textDecoration = 'underline';
    author.append(link);
    card.append(el('div', 'testi-stars', '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)), text, author);
    return card;
  }));
  section.querySelector('.section-kicker').textContent = 'भक्तों का विश्वास • REVIEWS';
  section.querySelector('.sample-note')?.remove();
})();
