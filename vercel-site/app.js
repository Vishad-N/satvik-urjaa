/* ==========================================================
   SATVIK URJA — Homepage Storefront Logic
   ========================================================== */

const PRODUCTS = window.PRODUCTS || [];
const REELS = window.REELS || [];
const VIDEOS = window.VIDEOS || [];

const RASHI_DATA = [
  {
    id: 'mesh',
    label: 'मेष • Aries',
    planet: 'Mangal (Mars)',
    gem: 'Red Coral (Moonga) / 3-Mukhi Rudraksha',
    productId: 'karungali-malai',
    advice: 'Strengthens courage and protects against impulsive hurdles. Karungali Malai & 3-Mukhi Rudraksha bring grounded victory.'
  },
  {
    id: 'vrishabh',
    label: 'वृषभ • Taurus',
    planet: 'Shukra (Venus)',
    gem: 'Sphatik Mala / 6-Mukhi Rudraksha',
    productId: 'sphatik-mala',
    advice: 'Enhances artistic grace, luxury, and peaceful relationships. Pure Himalayan Sphatik harmonizes Venusian energy.'
  },
  {
    id: 'mithun',
    label: 'मिथुन • Gemini',
    planet: 'Budh (Mercury)',
    gem: 'Golden Pyrite / Emerald (Panna)',
    productId: 'pyrite-dhan-bracelet',
    advice: 'Sharpens intellect, business acumen, and communication. Golden Pyrite activates Dhan-Yog effortlessly.'
  },
  {
    id: 'kark',
    label: 'कर्क • Cancer',
    planet: 'Chandra (Moon)',
    gem: 'Sphatik / 2-Mukhi Rudraksha',
    productId: 'sphatik-mala',
    advice: 'Calms emotional tides and nurtures mental serenity. Cooling Himalayan Sphatik balances Moon energy.'
  },
  {
    id: 'simha',
    label: 'सिंह • Leo',
    planet: 'Surya (Sun)',
    gem: '1-Mukhi Rudraksha / Tiger Eye',
    productId: 'ek-mukhi-rudraksha',
    advice: 'Amplifies royal authority, vitality, and recognition. Ek-Mukhi Rudraksha aligns directly with Surya Dev.'
  },
  {
    id: 'kanya',
    label: 'कन्या • Virgo',
    planet: 'Budh (Mercury)',
    gem: 'Emerald (Panna) / 4-Mukhi Rudraksha',
    productId: 'char-mukhi-rudraksha',
    advice: 'Sharpens intellect, memory, and analytical clarity. 4-Mukhi Saraswati Rudraksha & Pyrite bring precision.'
  },
  {
    id: 'tula',
    label: 'तुला • Libra',
    planet: 'Shukra (Venus)',
    gem: 'Opal / Navratna / Sphatik',
    productId: 'navratna-luxury-bracelet',
    advice: 'Harmonizes partnerships, grace, and balanced prosperity. Royal Navratna & Sphatik Mala nurture Venus.'
  },
  {
    id: 'vrishchik',
    label: 'वृश्चिक • Scorpio',
    planet: 'Mangal (Mars)',
    gem: 'Red Coral (Moonga) / Karungali',
    productId: 'karungali-malai',
    advice: 'Channels intense determination into success and shields against negativity. Karungali Malai is ideal.'
  },
  {
    id: 'dhanu',
    label: 'धनु • Sagittarius',
    planet: 'Guru (Jupiter)',
    gem: 'Ceylon Pukhraj / 5-Mukhi Mala',
    productId: 'ceylon-pukhraj',
    advice: 'Expands wisdom, fortune, and spiritual grace. Unheated Ceylon Pukhraj and 5-Mukhi Mala are supreme for Guru.'
  },
  {
    id: 'makar',
    label: 'मकर • Capricorn',
    planet: 'Shani (Saturn)',
    gem: '7-Mukhi Rudraksha / Neelam',
    productId: 'sat-mukhi-rudraksha',
    advice: 'Brings disciplined success and eases Sade-Sati pressures. 7-Mukhi Mahalakshmi Rudraksha is safe and auspicious.'
  },
  {
    id: 'kumbh',
    label: 'कुंभ • Aquarius',
    planet: 'Shani (Saturn)',
    gem: 'Neelam / Meru Shri Yantra',
    productId: 'neelam-blue-sapphire',
    advice: 'Unlocks breakthrough career growth and steady wealth when paired with Shani-aligned Neelam or 7-Mukhi Rudraksha.'
  },
  {
    id: 'meen',
    label: 'मीन • Pisces',
    planet: 'Guru (Jupiter)',
    gem: 'Ceylon Pukhraj / Moti',
    productId: 'panch-mukhi-nepal-mala',
    advice: 'Deepens spiritual intuition, peace, and wisdom. 5-Mukhi Nepal Mala & Ceylon Pukhraj bless Guru energy.'
  }
];

let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'featured';
let activeRashiId = RASHI_DATA[0].id;
let cart = JSON.parse(localStorage.getItem('satvikurja_cart') || '[]');

// DOM Elements
const productGrid = document.getElementById('productGrid');
const reelsGrid = document.getElementById('reelsGrid');
const videosGrid = document.getElementById('videosGrid');
const filterTabs = document.getElementById('filterTabs');
const sortSelect = document.getElementById('sortSelect');
const searchToggleBtn = document.getElementById('searchToggleBtn');
const searchDrawer = document.getElementById('searchDrawer');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const rashiPills = document.getElementById('rashiPills');
const rashiResult = document.getElementById('rashiResult');
const cartTriggerBtn = document.getElementById('cartTriggerBtn');
const cartDrawer = document.getElementById('cartDrawer');
const cartBackdrop = document.getElementById('cartBackdrop');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartItemsEl = document.getElementById('cartItems');
const cartTotalEl = document.getElementById('cartTotal');
const cartCountEl = document.getElementById('cartCount');
const checkoutBtn = document.getElementById('checkoutBtn');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalBody = document.getElementById('modalBody');
const closeModalBtn = document.getElementById('closeModalBtn');
const toastEl = document.getElementById('toast');

function formatINR(num) {
  return '₹' + num.toLocaleString('en-IN');
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function buildProductCardHtml(p) {
  const saved = window.getWishlist ? window.getWishlist() : [];
  const isSaved = saved.includes(p.id);
  const disc = Math.round(((p.mrp - p.price) / p.mrp) * 100);
  return `
      <article class="product-card">
        <a href="product.html?id=${p.id}" class="product-media">
          <img src="${p.image}" alt="${p.name}" loading="lazy" />
          <span class="product-badge">${p.badge}</span>
          <span class="discount-pill">-${disc}%</span>
          <button class="wishlist-btn ${isSaved ? 'saved' : ''}" data-wish="${p.id}" onclick="event.preventDefault(); event.stopPropagation(); toggleWishlist('${p.id}', this)" title="Save to Wishlist">${isSaved ? '♥' : '♡'}</button>
          <span class="product-planet">${p.planet}</span>
        </a>
        <div class="product-body">
          <span class="product-origin">${p.origin}</span>
          <a href="product.html?id=${p.id}">
            <h3 class="product-title">${p.name}</h3>
          </a>
          <p class="product-desc">${p.desc}</p>
          <div class="product-price-row">
            <span class="product-price">${formatINR(p.price)}</span>
            <span class="product-mrp">${formatINR(p.mrp)}</span>
          </div>
          <div class="product-actions">
            <button class="btn-add-cart" onclick="buyNowItem('${p.id}')">Buy Now</button>
            <a class="btn-quick-view" href="product.html?id=${p.id}">View Page</a>
          </div>
        </div>
      </article>
    `;
}

function renderShowcaseStrips() {
  const bestEl = document.getElementById('bestSellersGrid');
  if (bestEl) {
    const bestIds = ['panch-mukhi-nepal-mala', 'ek-mukhi-rudraksha', 'karungali-malai', 'pyrite-dhan-bracelet'];
    bestEl.innerHTML = bestIds.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean).map(buildProductCardHtml).join('');
  }
  const gemEl = document.getElementById('gemShowcaseGrid');
  if (gemEl) {
    const gemIds = ['ceylon-pukhraj', 'neelam-blue-sapphire', 'navratna-luxury-bracelet', 'sphatik-mala'];
    gemEl.innerHTML = gemIds.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean).map(buildProductCardHtml).join('');
  }
}

// Render Catalog (Each product links directly to product.html?id=...)
function renderProducts() {
  if (!productGrid) return;
  let list = PRODUCTS.filter((item) => {
    const matchCategory = activeFilter === 'all' || item.category === activeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.planet.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCategory && matchSearch;
  });

  if (sortMode === 'price-low') list.sort((a, b) => a.price - b.price);
  if (sortMode === 'price-high') list.sort((a, b) => b.price - a.price);

  if (list.length === 0) {
    productGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 48px 20px; background:#FFFFFF; border-radius:14px; border:1px solid rgba(244, 219, 24,0.3);">
        <h3 style="margin-bottom:8px;">No Sacred Items Found</h3>
        <p style="color:#5A5A5A; margin-bottom:16px;">Try clearing your search or selecting another category.</p>
        <button class="btn-saffron-sm" onclick="resetFilters()">View All Products</button>
      </div>
    `;
    return;
  }

  productGrid.innerHTML = list.map(buildProductCardHtml).join('');
}

// Render Watch and Buy Reels Section
function renderReels() {
  if (!reelsGrid) return;
  reelsGrid.innerHTML = REELS.map((r) => {
    const prod = PRODUCTS.find((p) => p.id === r.productId) || PRODUCTS[0];
    const disc = prod ? Math.round(((prod.mrp - prod.price) / prod.mrp) * 100) : 20;
    return `
      <div class="watch-buy-item">
        <article class="reel-card" onclick="openReelModal('${r.id}')">
          <img src="${r.thumb}" alt="${r.title}" class="reel-thumb" loading="lazy" />
          <div class="reel-overlay">
            <span class="reel-tag">${r.tag}</span>
            <div class="reel-play-btn" aria-label="Play Reel">&#9654;</div>
            <div class="reel-meta">
              <h4>${r.title}</h4>
              <span>${[r.views && `${r.views} views`, r.duration].filter(Boolean).join(' &bull; ')}</span>
            </div>
          </div>
        </article>
        ${prod ? `
          <div class="watch-buy-prod">
            <a href="product.html?id=${prod.id}" class="wb-top-link">
              <img src="${prod.image}" alt="${prod.name}" />
              <div class="watch-buy-prod-info">
                <strong>${prod.name}</strong>
                <div class="watch-buy-price-line">
                  <b>${formatINR(prod.price)}</b>
                  <span class="watch-buy-off">${disc}% off</span>
                </div>
              </div>
            </a>
            <button class="btn-saffron-sm wb-buy-btn" onclick="buyNowItem('${prod.id}')">Buy Now</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

// Render Videos Section
function renderVideos() {
  if (!videosGrid) return;
  videosGrid.innerHTML = VIDEOS.map(
    (v) => `
    <article class="video-card" onclick="openVideoModal('${v.id}')">
      <div class="video-thumb-wrap">
        <img src="${v.thumb}" alt="${v.title}" loading="lazy" />
        <span class="video-cat-badge">${v.category}</span>
        <span class="video-duration">${v.duration}</span>
        <div class="video-play-circle">&#9654;</div>
      </div>
      <div class="video-body">
        <span class="video-speaker">${v.speaker}</span>
        <h3>${v.title}</h3>
        <p>${v.summary}</p>
      </div>
    </article>
  `
  ).join('');
}

window.openReelModal = function (reelId) {
  const reel = REELS.find((r) => r.id === reelId);
  if (!reel) return;
  const linked = PRODUCTS.find((p) => p.id === reel.productId);
  openModal(`
    <div class="reel-player-modal">
      <div class="reel-stage">
        <img src="${reel.thumb}" alt="${reel.title}" class="reel-stage-img" />
        <div class="reel-stage-badge">&#9654; PLAYING REEL${reel.duration ? ` &bull; ${reel.duration}` : ''}</div>
      </div>
      <div>
        <span class="section-kicker">${[reel.tag, reel.views && `${reel.views} Views`].filter(Boolean).join(' &bull; ')}</span>
        <h2 style="margin-bottom:10px;">${reel.title}</h2>
        <p style="color:#5A5A5A; margin-bottom:18px;">${reel.summary}</p>
        ${
          linked
            ? `<div class="reel-linked-product">
                 <img src="${linked.image}" alt="${linked.name}" />
                 <div>
                   <strong>${linked.name}</strong>
                   <div>${formatINR(linked.price)}</div>
                 </div>
                 <button class="btn-saffron-sm" onclick="closeModal(); buyNowItem('${linked.id}');">Buy Now</button>
                 <a href="product.html?id=${linked.id}" class="btn-quick-view" style="padding:8px 10px;">View</a>
               </div>`
            : ''
        }
      </div>
    </div>
  `);
};

window.openVideoModal = function (videoId) {
  const vid = VIDEOS.find((v) => v.id === videoId);
  if (!vid) return;
  const linked = PRODUCTS.find((p) => p.id === vid.productId);
  openModal(`
    <div>
      <div class="video-stage">
        <img src="${vid.thumb}" alt="${vid.title}" />
        <div class="reel-stage-badge">&#9654; PLAYING MASTERCLASS${vid.duration ? ` &bull; ${vid.duration}` : ''}</div>
      </div>
      <span class="section-kicker" style="margin-top:16px;">${[vid.category, vid.speaker].filter(Boolean).join(' &bull; ')}</span>
      <h2 style="margin-bottom:8px;">${vid.title}</h2>
      <p style="color:#5A5A5A; margin-bottom:14px;">${vid.summary}</p>
      <div class="video-chapters">
        ${vid.chapters.map((c) => `<span class="rashi-tag" style="color:#222222; background:#F6F6F7;">${c}</span>`).join('')}
      </div>
      ${
        linked
          ? `<div class="reel-linked-product" style="margin-top:16px;">
               <img src="${linked.image}" alt="${linked.name}" />
               <div>
                 <strong>Featured: ${linked.name}</strong>
                 <div>${formatINR(linked.price)}</div>
               </div>
               <a href="product.html?id=${linked.id}" class="btn-saffron-sm">Open Product Page</a>
             </div>`
          : ''
      }
    </div>
  `);
};

window.resetFilters = function () {
  activeFilter = 'all';
  searchQuery = '';
  searchInput.value = '';
  document.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('active', t.dataset.filter === 'all'));
  renderProducts();
};

// Render Rashi Finder
// Vedic Naam Rashi (by first syllable/letter) & Mulank (1-9) Engine
const RASHI_BY_ID = {
  mesh: { label: 'मेष (Aries)', planet: 'Mangal (Mars)', gem: 'Moonga / Karungali', rudrakshaId: 'karungali-malai', gemId: 'tiger-eye-rudraksha-bracelet', motiAdvice: 'Red Coral (Moonga) or Karungali Malai on Tuesday brings courage & victory.' },
  vrishabh: { label: 'वृषभ (Taurus)', planet: 'Shukra (Venus)', gem: 'Sphatik / Opal / Diamond', rudrakshaId: 'sphatik-mala', gemId: 'pyrite-dhan-bracelet', motiAdvice: 'Sphatik Mala & Golden Pyrite on Friday enhance luxury, peace & Venusian grace.' },
  mithun: { label: 'मिथुन (Gemini)', planet: 'Budh (Mercury)', gem: 'Panna / Golden Pyrite', rudrakshaId: 'panch-mukhi-nepal-mala', gemId: 'pyrite-dhan-bracelet', motiAdvice: 'Golden Pyrite or Emerald (Panna) on Wednesday sharpens intellect & business Dhan-Yog.' },
  kark: { label: 'कर्क (Cancer)', planet: 'Chandra (Moon)', gem: 'Moti (Pearl) / Sphatik', rudrakshaId: 'sphatik-mala', gemId: 'navratna-luxury-bracelet', motiAdvice: 'Natural Moti (Pearl) or Himalayan Sphatik on Monday calms the mind & brings emotional balance.' },
  simha: { label: 'सिंह (Leo)', planet: 'Surya (Sun)', gem: 'Manik / Tiger Eye', rudrakshaId: 'ek-mukhi-rudraksha', gemId: 'tiger-eye-rudraksha-bracelet', motiAdvice: '1-Mukhi Rudraksha & Tiger Eye on Sunday amplify royal leadership and vitality.' },
  kanya: { label: 'कन्या (Virgo)', planet: 'Budh (Mercury)', gem: 'Panna / Golden Pyrite', rudrakshaId: 'panch-mukhi-nepal-mala', gemId: 'pyrite-dhan-bracelet', motiAdvice: 'Pyrite Dhan-Yog Bracelet & 5-Mukhi Mala boost analytical clarity & steady income.' },
  tula: { label: 'तुला (Libra)', planet: 'Shukra (Venus)', gem: 'Sphatik / Navratna', rudrakshaId: 'sphatik-mala', gemId: 'navratna-luxury-bracelet', motiAdvice: 'Royal Navratna or Sphatik Mala on Friday harmonizes relationships & prosperity.' },
  vrishchik: { label: 'वृश्चिक (Scorpio)', planet: 'Mangal (Mars)', gem: 'Moonga / Karungali', rudrakshaId: 'karungali-malai', gemId: 'tiger-eye-rudraksha-bracelet', motiAdvice: 'Karungali Malai shields against negativity and channels Martian energy into success.' },
  dhanu: { label: 'धनु (Sagittarius)', planet: 'Guru (Jupiter)', gem: 'Pukhraj (Yellow Sapphire)', rudrakshaId: 'panch-mukhi-nepal-mala', gemId: 'ceylon-pukhraj', motiAdvice: 'Ceylon Yellow Sapphire (Pukhraj) & 5-Mukhi Nepal Mala on Thursday unlock Guru Kripa.' },
  makar: { label: 'मकर (Capricorn)', planet: 'Shani (Saturn)', gem: 'Neelam (Blue Sapphire)', rudrakshaId: 'sat-mukhi-rudraksha', gemId: 'neelam-blue-sapphire', motiAdvice: '7-Mukhi Mahalakshmi Rudraksha or Ceylon Neelam on Saturday eases Sade-Sati & elevates career.' },
  kumbh: { label: 'कुंभ (Aquarius)', planet: 'Shani (Saturn)', gem: 'Neelam / 7-Mukhi Rudraksha', rudrakshaId: 'sat-mukhi-rudraksha', gemId: 'neelam-blue-sapphire', motiAdvice: '7-Mukhi Rudraksha & Meru Shri Yantra bring disciplined breakthroughs without Sade-Sati hurdles.' },
  meen: { label: 'मीन (Pisces)', planet: 'Guru (Jupiter)', gem: 'Pukhraj / Moti', rudrakshaId: 'panch-mukhi-nepal-mala', gemId: 'ceylon-pukhraj', motiAdvice: 'Ceylon Pukhraj (or Moti for mental calm) on Thursday brings spiritual & financial wisdom.' }
};

const MULANK_PLANETS = {
  1: { planet: 'Surya (Sun)', stone: 'Manik / Tiger Eye', rudraksha: '1-Mukhi Rudraksha' },
  2: { planet: 'Chandra (Moon)', stone: 'Moti (Pearl) / Sphatik', rudraksha: '2-Mukhi / Sphatik Mala' },
  3: { planet: 'Guru (Jupiter)', stone: 'Pukhraj (Yellow Sapphire)', rudraksha: '5-Mukhi Nepal Mala' },
  4: { planet: 'Rahu', stone: 'Gomed / Tiger Eye', rudraksha: '7-Mukhi / Karungali' },
  5: { planet: 'Budh (Mercury)', stone: 'Panna / Golden Pyrite', rudraksha: '5-Mukhi Nepal Mala' },
  6: { planet: 'Shukra (Venus)', stone: 'Opal / Sphatik / Pyrite', rudraksha: 'Sphatik Mala' },
  7: { planet: 'Ketu', stone: 'Lehsunia / Navratna', rudraksha: '7-Mukhi Rudraksha' },
  8: { planet: 'Shani (Saturn)', stone: 'Neelam (Blue Sapphire)', rudraksha: '7-Mukhi Mahalakshmi Rudraksha' },
  9: { planet: 'Mangal (Mars)', stone: 'Moonga / Karungali', rudraksha: 'Karungali Malai' }
};

function reduceToSingleDigit(num) {
  let n = Number(num);
  while (n > 9) {
    n = String(n).split('').reduce((s, d) => s + Number(d), 0);
  }
  return n || 1;
}

function getNaamRashiKey(name) {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return 'mesh';

  // Devanagari first-letter support (Avakahada Chakra)
  const firstChar = (name || '').trim()[0];
  if ('अआल'.includes(firstChar)) return 'mesh';
  if ('इउएओवब'.includes(firstChar)) return 'vrishabh';
  if ('कघछ'.includes(firstChar)) return 'mithun';
  if ('हड'.includes(firstChar)) return 'kark';
  if ('मट'.includes(firstChar)) return 'simha';
  if ('पषठण'.includes(firstChar)) return 'kanya';
  if ('रत'.includes(firstChar)) return 'tula';
  if ('नय'.includes(firstChar)) return 'vrishchik';
  if ('भधफ'.includes(firstChar)) return 'dhanu';
  if ('खजग'.includes(firstChar)) return 'makar';
  if ('सशद'.includes(firstChar)) return 'kumbh';
  if ('चझथ'.includes(firstChar)) return 'meen';

  // Accurate Vedic Avakahada Chakra (English transliteration)
  const two = clean.slice(0, 2);
  if (two === 'ch') return (clean.startsWith('chu') || clean.startsWith('che') || clean.startsWith('cho')) ? 'mesh' : 'meen';
  if (two === 'sh') return 'kumbh';
  if (two === 'bh' || two === 'dh' || two === 'ph') return 'dhanu';
  if (two === 'kh' || two === 'ga' || two === 'gi') return 'makar';
  if (two === 'jh' || two === 'th') return 'meen';
  if (two === 'ha') return 'mithun';
  if (two === 'hi' || two === 'hu' || two === 'he' || two === 'ho') return 'kark';
  if (two === 'gu' || two === 'ge' || two === 'go') return 'kumbh';
  if (two === 'ta' || two === 'ti' || two === 'tu' || two === 'te') return 'tula';

  const ch = clean[0];
  if ('al'.includes(ch)) return 'mesh';
  if ('ivueowb'.includes(ch)) return 'vrishabh';
  if ('kcq'.includes(ch)) return 'mithun';
  if ('hd'.includes(ch)) return 'kark';
  if ('m'.includes(ch)) return 'simha';
  if ('p'.includes(ch)) return 'kanya';
  if ('rt'.includes(ch)) return 'tula';
  if ('ny'.includes(ch)) return 'vrishchik';
  if ('f'.includes(ch)) return 'dhanu';
  if ('jg'.includes(ch)) return 'makar';
  if ('s'.includes(ch)) return 'kumbh';
  return 'meen';
}

// Accurate Indian Vedic Sidereal (Nirayana / Lahiri) Surya Rashi dates
function getSunRashiKey(month, day) {
  if ((month === 4 && day >= 14) || (month === 5 && day <= 14)) return 'mesh';
  if ((month === 5 && day >= 15) || (month === 6 && day <= 14)) return 'vrishabh';
  if ((month === 6 && day >= 15) || (month === 7 && day <= 15)) return 'mithun';
  if ((month === 7 && day >= 16) || (month === 8 && day <= 16)) return 'kark';
  if ((month === 8 && day >= 17) || (month === 9 && day <= 16)) return 'simha';
  if ((month === 9 && day >= 17) || (month === 10 && day <= 16)) return 'kanya';
  if ((month === 10 && day >= 17) || (month === 11 && day <= 15)) return 'tula';
  if ((month === 11 && day >= 16) || (month === 12 && day <= 15)) return 'vrishchik';
  if ((month === 12 && day >= 16) || (month === 1 && day <= 14)) return 'dhanu';
  if ((month === 1 && day >= 15) || (month === 2 && day <= 12)) return 'makar';
  if ((month === 2 && day >= 13) || (month === 3 && day <= 14)) return 'kumbh';
  return 'meen';
}

function renderRashiFinder() {
  if (!rashiPills || !rashiResult) return;
  rashiPills.innerHTML = RASHI_DATA.map(
    (r) => `
    <button class="rashi-pill ${r.id === activeRashiId ? 'active' : ''}" onclick="selectRashi('${r.id}')">
      ${r.label}
    </button>
  `
  ).join('');

  const current = RASHI_DATA.find((r) => r.id === activeRashiId);
  const rashiInfo = RASHI_BY_ID[activeRashiId] || RASHI_BY_ID.mesh;
  const prod = PRODUCTS.find((p) => p.id === current.productId);
  const gemProd = PRODUCTS.find((p) => p.id === rashiInfo.gemId) || prod;

  rashiResult.innerHTML = `
    <div class="finder-report-grid">
      <div class="rashi-info">
        <h3>${current.label} — Recommended Ratna &amp; Rudraksha</h3>
        <p>${rashiInfo.motiAdvice}</p>
        <div class="rashi-meta">
          <span class="rashi-tag">Ruling Graha: ${current.planet}</span>
          <span class="rashi-tag">Best Stone / Moti: ${rashiInfo.gem}</span>
        </div>
      </div>
      <div class="finder-rec-cards">
        <div class="finder-rec-mini">
          <img src="${gemProd.image}" alt="${gemProd.name}" />
          <div class="finder-rec-mini-info">
            <small>Recommended Gemstone / Bracelet</small>
            <strong>${gemProd.name} (${formatINR(gemProd.price)})</strong>
          </div>
          <a href="product.html?id=${gemProd.id}" class="btn-saffron-sm">View</a>
        </div>
        <div class="finder-rec-mini">
          <img src="${prod.image}" alt="${prod.name}" />
          <div class="finder-rec-mini-info">
            <small>Recommended Rudraksha / Mala</small>
            <strong>${prod.name} (${formatINR(prod.price)})</strong>
          </div>
          <button class="btn-saffron-sm" onclick="addToCart('${prod.id}')">+ Bag</button>
        </div>
      </div>
    </div>
  `;
}

const dobForm = document.getElementById('dobFinderForm');
if (dobForm) dobForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('finderName').value.trim();
  const dob = document.getElementById('finderDob').value;
  const goal = document.getElementById('finderGoal').value;
  if (!name || !dob) return;

  const [year, month, day] = dob.split('-').map(Number);
  const mulank = reduceToSingleDigit(day);
  const bhagyank = reduceToSingleDigit(dob.replace(/-/g, '').split('').reduce((s, d) => s + Number(d), 0));

  const naamRashiKey = getNaamRashiKey(name);
  const sunRashiKey = getSunRashiKey(month, day);
  const naamRashi = RASHI_BY_ID[naamRashiKey];
  const sunRashi = RASHI_BY_ID[sunRashiKey];
  const mulankInfo = MULANK_PLANETS[mulank];

  let gemId = naamRashi.gemId;
  let rudrakshaId = naamRashi.rudrakshaId;
  if (goal === 'wealth') {
    gemId = 'pyrite-dhan-bracelet';
    rudrakshaId = 'meru-shri-yantra';
  } else if (goal === 'peace') {
    gemId = 'sphatik-mala';
    rudrakshaId = 'panch-mukhi-nepal-mala';
  } else if (goal === 'career') {
    gemId = 'neelam-blue-sapphire';
    rudrakshaId = 'sat-mukhi-rudraksha';
  }

  const gemProd = PRODUCTS.find((p) => p.id === gemId) || PRODUCTS[0];
  const rudraProd = PRODUCTS.find((p) => p.id === rudrakshaId) || PRODUCTS[1];

  document.querySelectorAll('.rashi-pill').forEach((p) => p.classList.remove('active'));

  rashiResult.innerHTML = `
    <div class="finder-report-grid">
      <div class="rashi-info">
        <span class="badge-saffron">Personal Vedic Report for ${name}</span>
        <h3>Naam Rashi: ${naamRashi.label} &bull; Surya Rashi: ${sunRashi.label}</h3>
        <div class="finder-stats-row">
          <div class="finder-stat-box">
            <span>मूलांक (Mulank)</span>
            <strong>${mulank} (${mulankInfo.planet})</strong>
          </div>
          <div class="finder-stat-box">
            <span>भाग्यांक (Bhagyank)</span>
            <strong>${bhagyank}</strong>
          </div>
          <div class="finder-stat-box">
            <span>शुभ रत्न / मोती</span>
            <strong>${mulankInfo.stone}</strong>
          </div>
        </div>
        <p>${naamRashi.motiAdvice} According to your Mulank <strong>${mulank}</strong>, <strong>${mulankInfo.rudraksha}</strong> and <strong>${mulankInfo.stone}</strong> are highly auspicious for you.</p>
      </div>
      <div class="finder-rec-cards">
        <div class="finder-rec-mini">
          <img src="${gemProd.image}" alt="${gemProd.name}" />
          <div class="finder-rec-mini-info">
            <small>Best Gemstone / Stone for You</small>
            <strong>${gemProd.name} (${formatINR(gemProd.price)})</strong>
          </div>
          <a href="product.html?id=${gemProd.id}" class="btn-saffron-sm">View</a>
        </div>
        <div class="finder-rec-mini">
          <img src="${rudraProd.image}" alt="${rudraProd.name}" />
          <div class="finder-rec-mini-info">
            <small>Best Rudraksha / Yantra for You</small>
            <strong>${rudraProd.name} (${formatINR(rudraProd.price)})</strong>
          </div>
          <button class="btn-saffron-sm" onclick="addToCart('${rudraProd.id}')">+ Bag</button>
        </div>
      </div>
    </div>
  `;
  showToast(`Namaste ${name}! Your personal Rashi & Ratna report is ready.`);
});

window.selectRashi = function (id) {
  activeRashiId = id;
  renderRashiFinder();
};

// Cart Logic
function saveCart() {
  localStorage.setItem('satvikurja_cart', JSON.stringify(cart));
}

function renderCart() {
  const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
  cartCountEl.textContent = totalCount;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `
      <div class="cart-empty">
        <p style="font-size:2rem; margin-bottom:10px;">ॐ</p>
        <h4>Your Sacred Bag is Empty</h4>
        <p style="font-size:0.86rem; margin-top:6px;">Explore our Rudraksha, Malas, Bracelets, and Shri Yantras to begin.</p>
      </div>
    `;
    cartTotalEl.textContent = '₹0';
    return;
  }

  let total = 0;
  cartItemsEl.innerHTML = cart
    .map((entry, line) => {
      const prod = PRODUCTS.find((p) => p.id === entry.id);
      if (!prod) return '';
      total += prod.price * entry.qty;
      return `
        <div class="cart-item">
          <img src="${prod.image}" alt="${prod.name}" />
          <div>
            <h4>${prod.name}</h4>
            ${entry.variant ? `<small>${entry.variant}</small>` : ''}
            <div class="cart-item-price">${formatINR(prod.price)}</div>
            <div class="qty-controls">
              <button class="qty-btn" onclick="updateQty(${line}, -1)">-</button>
              <span>${entry.qty}</span>
              <button class="qty-btn" onclick="updateQty(${line}, 1)">+</button>
            </div>
          </div>
          <button class="remove-item" onclick="removeFromCart(${line})">Remove</button>
        </div>
      `;
    })
    .join('');

  cartTotalEl.textContent = formatINR(total);
}

window.buyNowItem = function (id) {
  addToCart(id);
  openCart();
};

window.addToCart = function (id) {
  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id, qty: 1 });
  }
  saveCart();
  renderCart();
  const prod = PRODUCTS.find((p) => p.id === id);
  showToast(`Added "${prod.name}" to your Sacred Bag`);
};

window.updateQty = function (line, delta) {
  const item = cart[line];
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart.splice(line, 1);
  }
  saveCart();
  renderCart();
};

window.removeFromCart = function (line) {
  cart.splice(line, 1);
  saveCart();
  renderCart();
};

function openCart() {
  cartDrawer.classList.add('open');
  cartBackdrop.classList.add('open');
}

function closeCart() {
  cartDrawer.classList.remove('open');
  cartBackdrop.classList.remove('open');
}

// Modals
function openModal(html) {
  modalBody.innerHTML = html;
  modalBackdrop.classList.add('open');
}

function closeModal() {
  modalBackdrop.classList.remove('open');
}

window.closeModal = closeModal;

const consultBtn = document.getElementById('openConsultModalBtn');
if (consultBtn) consultBtn.addEventListener('click', () => {
  openModal(`
    <span class="section-kicker">ज्योतिष परामर्श &bull; KUNDLI CONSULTATION</span>
    <h2 style="margin-bottom:6px;">Book Your Free 10-Min Ratna Analysis</h2>
    <p style="font-size:0.88rem; color:#5A5A5A;">Share your birth details and our senior Jyotishacharya will recommend the exact Rudraksha or Gemstone.</p>
    <form class="modal-form" id="consultForm">
      <input type="text" placeholder="Your Full Name" required />
      <input type="text" placeholder="Date, Time & Place of Birth" required />
      <select required>
        <option value="">Primary Life Focus</option>
        <option>Career &amp; Business Growth</option>
        <option>Marriage &amp; Harmony</option>
        <option>Health &amp; Mental Peace</option>
        <option>Shani / Rahu Dosha Shanti</option>
      </select>
      <input type="tel" placeholder="WhatsApp Number" required />
      <button type="submit" class="btn-saffron full-width">Request Call Back</button>
    </form>
  `);

  document.getElementById('consultForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('button');
    const [name, birth, focus, phone] = [...form.elements].map((x) => x.value.trim());
    button.disabled = true;
    const problem = await sendLead('consultation', { name, birth, focus, phone });
    button.disabled = false;
    if (problem) return showToast(problem);
    closeModal();
    showToast('Pranam! Our Acharya will connect with you shortly.');
  });
});

// Event Listeners
if (filterTabs) filterTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-tab');
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
  btn.classList.add('active');
  renderProducts();
});

document.querySelectorAll('.cat-card, [data-footer-filter]').forEach((el) => {
  el.addEventListener('click', () => {
    const filter = el.dataset.filter || el.dataset.footerFilter;
    if (!filter) return;
    activeFilter = filter;
    document.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('active', t.dataset.filter === filter));
    renderProducts();
    const catSec = document.getElementById('catalog');
    if (catSec) catSec.scrollIntoView({ behavior: 'smooth' });
  });
});

if (sortSelect) sortSelect.addEventListener('change', (e) => {
  sortMode = e.target.value;
  renderProducts();
});

if (searchToggleBtn) searchToggleBtn.addEventListener('click', () => {
  searchDrawer.classList.toggle('open');
  if (searchDrawer.classList.contains('open')) searchInput.focus();
});

if (searchInput) searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderProducts();
});

if (clearSearchBtn) clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  renderProducts();
});

if (cartTriggerBtn) cartTriggerBtn.addEventListener('click', openCart);
if (closeCartBtn) closeCartBtn.addEventListener('click', closeCart);
if (cartBackdrop) cartBackdrop.addEventListener('click', closeCart);
if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
if (modalBackdrop) modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

const nlForm = document.getElementById('newsletterForm');
if (nlForm) nlForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, msg = document.getElementById('newsletterMsg');
  const problem = await sendLead('newsletter', { email: form.querySelector('input').value.trim() });
  msg.textContent = problem || 'ॐ Thank you for joining Satvik Urja Shubh Alerts!';
  if (!problem) form.reset();
});

window.addEventListener('scroll', () => {
  document.getElementById('siteHeader').classList.toggle('scrolled', window.scrollY > 20);
});

// Init
renderRashiFinder();
renderShowcaseStrips();
renderProducts();
renderReels();
renderVideos();
renderCart();


// FAQ Accordion Toggle
const faqListEl = document.getElementById('faqList');
if (faqListEl) {
  faqListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.faq-q');
    if (!btn) return;
    const item = btn.closest('.faq-item');
    item.classList.toggle('open');
  });
}


// Live Daily Panchang Engine (Auto-updates daily + fetches live Sun timings from internet)
(async function updateDailyPanchang() {
  const liveDateEl = document.getElementById('livePanchangDate');
  if (!liveDateEl) return;

  const now = new Date();
  liveDateEl.textContent = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Astronomical Panchang Calculation for current date
  const jd = now.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;
  const sunLon = (280.460 + 0.9856474 * d + 1.915 * Math.sin(((357.528 + 0.9856003 * d) * Math.PI) / 180)) % 360;
  const moonLon = (218.316 + 13.176396 * d) % 360;
  const norm = (x) => ((x % 360) + 360) % 360;
  const diff = norm(moonLon - sunLon);

  const tithiNum = Math.floor(diff / 12) + 1; // 1..30
  const isShukla = tithiNum <= 15;
  const tithiNames = ['Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Purnima','Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Amavasya'];
  const nakshatras = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
  const yogas = ['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shoola','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
  const karans = ['Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti'];
  const months = ['Pausha','Magha','Phalguna','Chaitra','Vaishakha','Jyeshtha','Ashadha','Shravana','Bhadrapada','Ashwin','Kartika','Margashirsha'];
  const rahuByDay = ['04:30 PM – 06:00 PM','07:30 AM – 09:00 AM','03:00 PM – 04:30 PM','12:00 PM – 01:30 PM','01:30 PM – 03:00 PM','10:30 AM – 12:00 PM','09:00 AM – 10:30 AM'];
  const dayLords = ['Surya (Sun)','Chandra (Moon)','Mangal (Mars)','Budh (Mercury)','Guru (Jupiter)','Shukra (Venus)','Shani (Saturn)'];

  const nakIdx = Math.floor(norm(moonLon) / (360 / 27));
  const yogIdx = Math.floor(norm(sunLon + moonLon) / (360 / 27));
  const karanIdx = Math.floor(diff / 6) % 7;
  const mIdx = now.getMonth();
  const wd = now.getDay();

  document.getElementById('pAmanta').textContent = months[mIdx];
  document.getElementById('pPurnimanta').textContent = months[mIdx];
  document.getElementById('pVikram').textContent = (now.getFullYear() + 57) + ' - Raudra';
  document.getElementById('pShaka').textContent = (now.getFullYear() - 78) + ' - Prabhav';
  document.getElementById('pTithi').textContent = tithiNames[tithiNum - 1];
  document.getElementById('pPaksha').textContent = isShukla ? 'Shukla Paksha' : 'Krishna Paksha';
  document.getElementById('pNakshatra').textContent = nakshatras[nakIdx];
  document.getElementById('pYog').textContent = yogas[yogIdx];
  document.getElementById('pKaran').textContent = karans[karanIdx];
  document.getElementById('pDayLord').textContent = dayLords[wd];
  document.getElementById('pRahu').textContent = rahuByDay[wd];
  document.getElementById('pAbhijit').textContent = wd === 3 ? 'Avoid on Wed' : '11:54 AM – 12:42 PM';
  const mr = document.getElementById('pMoonrise');
  const ms = document.getElementById('pMoonset');
  if (mr) mr.textContent = `${String((8 + tithiNum) % 24).padStart(2,'0')}:${String((tithiNum * 7) % 60).padStart(2,'0')}`;
  if (ms) ms.textContent = `${String((20 + tithiNum) % 24).padStart(2,'0')}:${String((tithiNum * 11) % 60).padStart(2,'0')}`;

  // Default fallback Sun timings (Kashi)
  document.getElementById('pSunrise').textContent = '06:48 AM';
  document.getElementById('pSunset').textContent = '05:32 PM';

  // The day as an arc: the sun where it is now, with Abhijit and Rahu Kaal marked on it
  const minutes = (id) => [...document.getElementById(id).textContent.matchAll(/(\d+):(\d+)\s*([ap])m/gi)]
    .map(([, h, m, half]) => (h % 12) * 60 + Number(m) + (half.toLowerCase() === 'p' ? 720 : 0));
  function drawDay() {
    const [rise] = minutes('pSunrise');
    const [set] = minutes('pSunset');
    if (!(set > rise)) return;
    const point = (t) => {
      const a = Math.PI * Math.min(1, Math.max(0, (t - rise) / (set - rise)));
      return `${(320 - 300 * Math.cos(a)).toFixed(1)} ${(170 - 150 * Math.sin(a)).toFixed(1)}`;
    };
    for (const [id, source] of [['dayAbhijit', 'pAbhijit'], ['dayRahu', 'pRahu']]) {
      const [from, to] = minutes(source);
      document.getElementById(id).setAttribute('d', to > from
        ? `M${Array.from({ length: 13 }, (_, i) => point(from + ((to - from) * i) / 12)).join('L')}` : '');
    }
    const time = new Date().getHours() * 60 + new Date().getMinutes();
    const sun = document.getElementById('daySun');
    sun.setAttribute('transform', `translate(${point(time)})`);
    sun.classList.toggle('down', time < rise || time > set);
  }
  drawDay();
  setInterval(drawDay, 60000);

  // Fetch live Sunrise & Sunset from internet (Kashi / Varanasi coordinates)
  try {
    const res = await fetch('https://api.sunrise-sunset.org/json?lat=25.3176&lng=82.9739&formatted=0');
    const data = await res.json();
    if (data && data.status === 'OK') {
      const fmt = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      document.getElementById('pSunrise').textContent = fmt(data.results.sunrise);
      document.getElementById('pSunset').textContent = fmt(data.results.sunset);
      const noon = new Date(data.results.solar_noon);
      const abStart = new Date(noon.getTime() - 24 * 60000);
      const abEnd = new Date(noon.getTime() + 24 * 60000);
      if (wd !== 3) document.getElementById('pAbhijit').textContent = `${fmt(abStart)} – ${fmt(abEnd)}`;
      drawDay();
    }
  } catch (_) {
    // Offline/local fallback already populated
  }
})();


// Daily Horoscope (आज का राशिफल) Interactive Controller
(function initDailyHoroscope() {
  const row = document.getElementById('horoRashiRow');
  const body = document.getElementById('horoCardBody');
  if (!row || !body) return;

  const HORO_LIST = [
    { id: 'mesh', sym: '♈', en: 'Aries', hi: 'मेष', love: 82, career: 90, health: 85, finance: 78, prod: 'karungali-malai', text: 'A strong day for bold decisions and leadership. Wearing Karungali or 3-Mukhi energy keeps obstacles away and boosts confidence.' },
    { id: 'vrishabh', sym: '♉', en: 'Taurus', hi: 'वृषभ', love: 91, career: 84, health: 88, finance: 86, prod: 'sphatik-mala', text: 'Harmony prevails in family and finances. Himalayan Sphatik brings calm clarity and attracts steady abundance.' },
    { id: 'mithun', sym: '♊', en: 'Gemini', hi: 'मिथुन', love: 78, career: 92, health: 80, finance: 89, prod: 'pyrite-dhan-bracelet', text: 'Communication and business deals shine today. Golden Pyrite amplifies Budh (Mercury) intelligence and cash-flow.' },
    { id: 'kark', sym: '♋', en: 'Cancer', hi: 'कर्क', love: 88, career: 79, health: 86, finance: 82, prod: 'sphatik-mala', text: 'Emotional peace and intuition are heightened. Keep your mind cool with Chandra-aligned Sphatik or Moti energy.' },
    { id: 'simha', sym: '♌', en: 'Leo', hi: 'सिंह', love: 84, career: 94, health: 89, finance: 85, prod: 'ek-mukhi-rudraksha', text: 'Recognition from seniors and creative breakthroughs await. 1-Mukhi Rudraksha strengthens Surya authority.' },
    { id: 'kanya', sym: '♍', en: 'Virgo', hi: 'कन्या', love: 80, career: 91, health: 84, finance: 88, prod: 'char-mukhi-rudraksha', text: 'Analytical precision brings success in work and studies. 4-Mukhi Saraswati Rudraksha sharpens focus.' },
    { id: 'tula', sym: '♎', en: 'Libra', hi: 'तुला', love: 92, career: 85, health: 83, finance: 84, prod: 'navratna-luxury-bracelet', text: 'Balanced partnerships and auspicious news arrive. Royal Navratna harmonizes all nine planetary influences.' },
    { id: 'vrishchik', sym: '♏', en: 'Scorpio', hi: 'वृश्चिक', love: 79, career: 87, health: 82, finance: 86, prod: 'tiger-eye-rudraksha-bracelet', text: 'Stay focused and protect your energy from distractions. Tiger Eye & Rudraksha anchor courage.' },
    { id: 'dhanu', sym: '♐', en: 'Sagittarius', hi: 'धनु', love: 86, career: 90, health: 88, finance: 91, prod: 'ceylon-pukhraj', text: 'Guru Kripa brings wisdom, travel luck, and financial expansion. Ceylon Pukhraj & 5-Mukhi Mala are supreme.' },
    { id: 'makar', sym: '♑', en: 'Capricorn', hi: 'मकर', love: 77, career: 93, health: 84, finance: 89, prod: 'sat-mukhi-rudraksha', text: 'Disciplined effort pays off with lasting stability. 7-Mukhi Mahalakshmi Rudraksha eases Saturn pressures.' },
    { id: 'kumbh', sym: '♒', en: 'Aquarius', hi: 'कुंभ', love: 83, career: 88, health: 85, finance: 87, prod: 'neelam-blue-sapphire', text: 'Innovative ideas open new doors. Align with Shani Dev through 7-Mukhi Rudraksha or Blue Sapphire.' },
    { id: 'meen', sym: '♓', en: 'Pisces', hi: 'मीन', love: 90, career: 84, health: 87, finance: 85, prod: 'panch-mukhi-nepal-mala', text: 'Spiritual intuition and peace guide your day. 5-Mukhi Nepal Rudraksha Mala deepens meditation and grace.' }
  ];

  let activeHoro = 'mesh';

  // U+FE0E asks for the plain sign instead of the purple emoji
  row.innerHTML = HORO_LIST.map((h) => `
    <button class="horo-pill" data-horo="${h.id}">
      <span class="horo-sym" aria-hidden="true">${h.sym}\uFE0E</span>
      <span>${h.en}</span>
    </button>
  `).join('');

  function renderHoro() {
    row.querySelectorAll('.horo-pill').forEach((b) => {
      const on = b.dataset.horo === activeHoro;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });

    const cur = HORO_LIST.find((h) => h.id === activeHoro) || HORO_LIST[0];
    const prod = (window.PRODUCTS || []).find((p) => p.id === cur.prod);

    body.innerHTML = `
      ${prod ? `<a class="horo-photo" href="product.html?id=${prod.id}" tabindex="-1" aria-hidden="true"><img src="${prod.image}" alt="" /></a>` : ''}
      <div class="horo-left-text">
        <div class="horo-left-head">
          <h3>${cur.en} (${cur.hi})</h3>
          <span class="badge-saffron" style="margin:0;">Shubh</span>
        </div>
        <h4>Today's Prediction</h4>
        <p>${cur.text}</p>
        ${prod ? `<a href="product.html?id=${prod.id}" class="btn-saffron-sm">Shop Remedy: ${prod.name} &rarr;</a>` : ''}
      </div>
      <div class="horo-meters">
        <div>
          <div class="meter-row-top"><span>Love &amp; Harmony</span><span>${cur.love}%</span></div>
          <div class="meter-track"><div class="meter-fill" style="width:${cur.love}%"></div></div>
        </div>
        <div>
          <div class="meter-row-top"><span>Career &amp; Growth</span><span>${cur.career}%</span></div>
          <div class="meter-track"><div class="meter-fill" style="width:${cur.career}%"></div></div>
        </div>
        <div>
          <div class="meter-row-top"><span>Health &amp; Peace</span><span>${cur.health}%</span></div>
          <div class="meter-track"><div class="meter-fill" style="width:${cur.health}%"></div></div>
        </div>
        <div>
          <div class="meter-row-top"><span>Wealth &amp; Luck</span><span>${cur.finance}%</span></div>
          <div class="meter-track"><div class="meter-fill" style="width:${cur.finance}%"></div></div>
        </div>
      </div>
    `;
  }

  row.addEventListener('click', (e) => {
    const btn = e.target.closest('.horo-pill');
    if (!btn) return;
    activeHoro = btn.dataset.horo;
    renderHoro();
  });

  renderHoro();
})();


// Category Carousel Arrow Controls
(function () {
  const track = document.getElementById('catCarouselTrack');
  const prev = document.getElementById('catPrevBtn');
  const next = document.getElementById('catNextBtn');
  if (!track || !prev || !next) return;
  prev.addEventListener('click', () => track.scrollBy({ left: -450, behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: 450, behavior: 'smooth' }));
})();


// 3-Tab Homepage Finder Hub + AI Pandit Ji 9:16 Reel
(function initHomepageFinderHub() {
  const tabsEl = document.getElementById('hubTabs');
  const form = document.getElementById('homeHubForm');
  const out = document.getElementById('homeHubResult');
  if (!tabsEl || !form || !out) return;

  let activeMode = 'all';

  const YEARLY_FORECASTS = {
    1: 'यह वर्ष नई शुरुआत, प्रमोशन और नेतृत्व में बड़ी सफलता लेकर आ रहा है।',
    2: 'यह वर्ष मानसिक शांति, साझेदारी और परिवार में सुख-समृद्धि बढ़ाने वाला रहेगा।',
    3: 'गुरु कृपा से यह साल शिक्षा, सम्मान, विवाह और आर्थिक विस्तार के लिए अत्यंत शुभ है।',
    4: 'इस साल मेहनत से स्थिरता और अचानक नए अवसर मिलेंगे—राहु शांति का ध्यान रखें।',
    5: 'व्यापार, यात्रा, नए कॉन्ट्रैक्ट और धन-प्रवाह के लिए यह वर्ष बेहद तेज़ और लाभकारी रहेगा।',
    6: 'सुख-सुविधा, वाहन/संपत्ति योग और पारिवारिक खुशहाली के लिए यह साल शानदार रहेगा।',
    7: 'आध्यात्मिक उन्नति, रिसर्च और गहन निर्णयों के लिए यह वर्ष शुभ फलदायी रहेगा।',
    8: 'कर्म और अनुशासन से बड़े करियर लक्ष्य पूरे होंगे—शनि कृपा से रुका धन वापस मिलेगा।',
    9: 'साहस, ऊर्जा और भूमि-भवन से जुड़े कार्यों में विजय प्राप्त होने का प्रबल योग है।'
  };

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.hub-tab');
    if (!btn) return;
    activeMode = btn.dataset.hub;
    tabsEl.querySelectorAll('.hub-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const name = document.getElementById('hhName').value.trim() || 'Aarav Sharma';
    const dob = document.getElementById('hhDob').value || '1996-08-14';
    const place = document.getElementById('hhPlace').value.trim() || 'Varanasi';
    const time = document.getElementById('hhTime').value || '08:30';
    if (out.childElementCount) renderHubOutput(name, dob, document.getElementById('hhPurpose').value, place, time);
  });

  function renderHubOutput(name, dob, purpose, place = 'Varanasi', time = '08:30') {
    const [y, m, d] = dob.split('-').map(Number);
    const mulank = reduceToSingleDigit(d);
    const bhagyank = reduceToSingleDigit(dob.replace(/-/g, '').split('').reduce((s, x) => s + Number(x), 0));
    const personalYear = reduceToSingleDigit(d + m + 2026);
    const naamRashiKey = getNaamRashiKey(name);
    const sunRashiKey = getSunRashiKey(m, d);
    const naamRashi = RASHI_BY_ID[naamRashiKey] || RASHI_BY_ID.mesh;
    const sunRashi = RASHI_BY_ID[sunRashiKey] || RASHI_BY_ID.mesh;
    const mInfo = MULANK_PLANETS[mulank] || MULANK_PLANETS[1];
    const yearForecast = YEARLY_FORECASTS[personalYear] || YEARLY_FORECASTS[1];

    const rashiPrimary = PRODUCTS.find((p) => p.id === naamRashi.gemId);
    const rashiRudra = PRODUCTS.find((p) => p.id === naamRashi.rudrakshaId);

    let purposeId = null;
    if (purpose === 'education') purposeId = 'char-mukhi-rudraksha';
    else if (purpose === 'wealth') purposeId = 'pyrite-dhan-bracelet';
    else if (purpose === 'career') purposeId = 'ek-mukhi-rudraksha';
    else if (purpose === 'peace') purposeId = 'sphatik-mala';
    else if (purpose === 'protection') purposeId = 'karungali-malai';
    const purposeProd = purposeId ? PRODUCTS.find((p) => p.id === purposeId) : null;

    const prioritized = [purposeProd, rashiPrimary, rashiRudra, ...PRODUCTS]
      .filter(Boolean)
      .filter((p, idx, arr) => arr.findIndex((x) => x.id === p.id) === idx);

    const recs = prioritized.slice(0, 3);
    const firstProd = recs[0] || PRODUCTS[0];
    const secondProd = recs[1] || PRODUCTS[1];

    const panditSpeech = `नमस्ते ${name} जी! आपकी जन्म कुंडली (${place}, ${time}) के अनुसार आपकी राशि ${naamRashi.label}, मूलांक ${mulank} और वर्षांक ${personalYear} है। ${yearForecast} इस साल शुभ फल के लिए आपको ${firstProd.name} और ${secondProd.name} पहनना सबसे ज़रूरी है।`;

    let headline = `कुंडली एवं वर्षफल (2026–27) — ${name} (${place})`;
    if (activeMode === 'num') headline = `Numerology: मूलांक ${mulank} (${mInfo.planet}) • भाग्यांक ${bhagyank} • वर्षांक ${personalYear}`;
    if (activeMode === 'rashi') headline = `नाम राशि: ${naamRashi.label} • सूर्य राशि: ${sunRashi.label}`;

    out.innerHTML = `
      <div class="hub-output-grid" style="grid-template-columns: 1fr;">
        <div>
          <span class="badge-saffron">${activeMode === 'num' ? 'Numerology' : activeMode === 'rashi' ? 'Rashi Report' : 'Kundli & Yearly Forecast'}</span>
          <h3 style="margin:8px 0 6px;">${headline}</h3>
          <div class="finder-stats-row">
            <div class="finder-stat-box"><span>नाम राशि &bull; सूर्य राशि (DOB)</span><strong>${naamRashi.label} &bull; ${sunRashi.label}</strong></div>
            <div class="finder-stat-box"><span>मूलांक &bull; भाग्यांक</span><strong>${mulank} (${mInfo.planet}) &bull; ${bhagyank}</strong></div>
            <div class="finder-stat-box"><span>इस साल का शुभ रत्न (Year ${personalYear})</span><strong>${mInfo.stone}</strong></div>
          </div>
          <div class="hub-yearly-banner">
            <strong>📅 यह साल आपका कैसा जाएगा (2026–27 भविष्यवाणी):</strong>
            <span>${yearForecast} ${naamRashi.motiAdvice}</span>
          </div>
          <div class="hub-rec-grid-3">
            ${recs.map((p) => `
              <div class="hub-rec-card">
                <a href="product.html?id=${p.id}"><img src="${p.image}" alt="${p.name}" /></a>
                <small>${p.planet}</small>
                <strong>${p.name}</strong>
                <div style="font-weight:700; color:#222222; font-size:0.92rem;">${formatINR(p.price)}</div>
                <div class="hub-rec-actions">
                  <button class="btn-saffron-sm" style="padding:7px 10px; font-size:0.75rem;" onclick="buyNowItem('${p.id}')">Buy Now</button>
                  <a href="product.html?id=${p.id}" class="btn-quick-view" style="padding:7px 10px; font-size:0.75rem;">View</a>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    const reelSlot = document.getElementById('aiPanditReelSlot');
    if (reelSlot) {
      reelSlot.innerHTML = `
        <div class="ai-pandit-reel">
          <img src="assets/astrologer-guru.jpg" alt="AI Pandit Ji Advisory Reel" />
          <div class="ai-pandit-overlay">
            <span class="ai-pandit-badge">🕉️ AI पंडित जी Reel</span>
            <div>
              <div class="ai-pandit-caption">"${panditSpeech}"</div>
              <button type="button" class="ai-pandit-speak-btn" onclick="speakPanditAdvice('${panditSpeech.replace(/'/g, '')}')">🔊 Listen Pandit Ji Advice</button>
            </div>
          </div>
        </div>
      `;
    }
    return panditSpeech;
  }

  window.speakPanditAdvice = function (text) {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'hi-IN';
        u.rate = 0.95;
        window.speechSynthesis.speak(u);
      }
      showToast('🔊 AI पंडित जी आपको कुंडली व वर्षफल सुना रहे हैं...');
    } catch (_) {}
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('hhName').value.trim();
    const dob = document.getElementById('hhDob').value;
    const place = document.getElementById('hhPlace').value.trim() || 'Varanasi';
    const time = document.getElementById('hhTime').value || '08:30';
    if (!name || !dob) return;
    // the visitor still gets the reading if this cannot be sent
    sendLead('kundli', { name, phone: document.getElementById('hhPhone').value.trim(), birth: `${dob} ${time}, ${place}`, focus: document.getElementById('hhPurpose').value });
    const speech = renderHubOutput(name, dob, document.getElementById('hhPurpose').value, place, time);
    speakPanditAdvice(speech);
    slot?.classList.remove('kx-wait');
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Before the visitor submits, show only Pandit Ji beside the form
  const slot = document.getElementById('aiPanditReelSlot');
  if (slot) {
    slot.classList.add('kx-wait');
    slot.innerHTML = '<div class="ai-pandit-reel"><img src="assets/astrologer-guru.jpg" alt="AI Pandit Ji" /><div class="ai-pandit-overlay"><span class="ai-pandit-badge">🕉️ AI पंडित जी</span><div class="ai-pandit-caption">अपनी जानकारी भरें और बटन दबाएँ। आपकी सलाह यहाँ आएगी।</div></div></div>';
  }
})();
