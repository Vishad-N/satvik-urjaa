// The product card of the home page and of "Related Sacred Treasures" on every product page.
// The page that uses it provides formatINR and addToCart.

const CARD_LABELS = { rudraksha: 'Rudraksha', mala: 'Mala', bracelet: 'Bracelet', gemstone: 'Gemstone', yantra: 'Yantra', puja: 'Puja & Vastu' };

// Several products share one photo. These have their own crop of it in assets/cards;
// a product whose photo has since been changed shows the new photo instead.
const CARD_CROPS = {
  'tiger-eye-rudraksha-bracelet': 'assets/mala-bracelet.jpg',
  'pyrite-dhan-bracelet': 'assets/pyrite-bracelet.jpg',
  'navratna-luxury-bracelet': 'assets/pyrite-bracelet.jpg',
  'ceylon-pukhraj': 'assets/pukhraj-neelam.jpg',
  'neelam-blue-sapphire': 'assets/pukhraj-neelam.jpg',
  'sat-mukhi-rudraksha': 'assets/hero-rudraksha.jpg',
  'char-mukhi-rudraksha': 'assets/hero-rudraksha.jpg',
  'gauri-shankar-rudraksha': 'assets/hero-rudraksha.jpg',
  'kashi-puja-box': 'assets/hero-rudraksha.jpg',
};

const cardPhoto = (p) => CARD_CROPS[p.id] === p.image ? `assets/cards/${p.id}.jpg` : p.image;

function buildProductCardHtml(p) {
  const isSaved = Boolean(window.getWishlist?.().includes(p.id));
  const off = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  return `
      <article class="product-card pcard">
        <a href="product.html?id=${p.id}" class="pcard-photo" tabindex="-1" aria-hidden="true"><img src="${cardPhoto(p)}" alt="" loading="lazy" /></a>
        <button class="wishlist-btn ${isSaved ? 'saved' : ''}" data-wish="${p.id}" onclick="toggleWishlist('${p.id}', this)" title="Save to Wishlist" aria-label="Save ${p.name} to wishlist">${isSaved ? '♥' : '♡'}</button>
        <div class="pcard-body">
          <span class="pcard-type">${CARD_LABELS[p.category] ?? ''}</span>
          <h3 class="pcard-name"><a href="product.html?id=${p.id}" title="${p.name}">${p.name}</a></h3>
          <div class="pcard-price">
            <strong>${formatINR(p.price)}</strong>
            ${off ? `<span class="pcard-mrp"><span class="pcard-sr">MRP </span><s>${formatINR(p.mrp)}</s></span><span class="pcard-off">${off}% off</span>` : ''}
          </div>
          <button class="btn-add-cart" onclick="addToCart('${p.id}')" aria-label="Add ${p.name} to cart">Add to Cart</button>
        </div>
      </article>
    `;
}
