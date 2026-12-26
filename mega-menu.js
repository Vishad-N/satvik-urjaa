/* ==========================================================
   SATVIK URJA — Full-Width Luxury Mega-Menu Controller
   ========================================================== */

/* 0. ADMIN LIVE MENU SYNC (Runs FIRST so Mega-Menu & Sub-Dropdowns attach after) */
(function () {
  try {
    const raw = localStorage.getItem('satvikurja_admin_menus');
    if (!raw) return;
    const menus = JSON.parse(raw);
    const chevron = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>`;
    const mainNav = document.querySelector('.main-nav');
    if (mainNav && Array.isArray(menus.topNav) && menus.topNav.length) {
      mainNav.innerHTML = menus.topNav
        .filter((m) => m.visible !== false)
        .map((m) => `<div class="nav-item"><a href="${m.href}" class="nav-link">${m.label} ${chevron}</a></div>`)
        .join('');
    }
    const ribbon = document.querySelector('.sub-cat-inner');
    if (ribbon && Array.isArray(menus.ribbon) && menus.ribbon.length) {
      ribbon.innerHTML = menus.ribbon
        .filter((m) => m.visible !== false)
        .map((m) => `<a href="${m.href}" class="sub-cat-link">${m.label}</a>`)
        .join('');
    }
  } catch (_) {}
})();

(function () {
  const PRODUCTS = window.PRODUCTS || [];
  const header = document.getElementById('siteHeader');
  if (!header) return;

  const MEGA_DATA = {
    rudraksha: [
      {
        label: 'Nepal Ek-Mukhi & Rare Beads',
        thumb: 'assets/hero-rudraksha.jpg',
        items: ['ek-mukhi-rudraksha', 'sat-mukhi-rudraksha', 'panch-mukhi-nepal-mala', 'karungali-malai']
      },
      {
        label: 'Siddha Rudraksha Japa Malas',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['panch-mukhi-nepal-mala', 'sphatik-mala', 'karungali-malai', 'ek-mukhi-rudraksha']
      },
      {
        label: 'Shani & Lakshmi Rudraksha',
        thumb: 'assets/hero-rudraksha.jpg',
        items: ['sat-mukhi-rudraksha', 'meru-shri-yantra', 'neelam-blue-sapphire', 'panch-mukhi-nepal-mala']
      }
    ],
    gemstone: [
      {
        label: 'Pyrite & Dhan-Yog Wearables',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['pyrite-dhan-bracelet', 'tiger-eye-rudraksha-bracelet', 'navratna-luxury-bracelet', 'meru-shri-yantra']
      },
      {
        label: 'Ceylon Pukhraj & Neelam',
        thumb: 'assets/yantra-gems.jpg',
        items: ['ceylon-pukhraj', 'neelam-blue-sapphire', 'navratna-luxury-bracelet', 'sat-mukhi-rudraksha']
      },
      {
        label: 'Tiger Eye Power Wearables',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['tiger-eye-rudraksha-bracelet', 'karungali-malai', 'pyrite-dhan-bracelet', 'ek-mukhi-rudraksha']
      },
      {
        label: 'Sphatik & Cooling Crystals',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['sphatik-mala', 'panch-mukhi-nepal-mala', 'navratna-luxury-bracelet', 'kashi-puja-box']
      }
    ],
    bracelet: [
      {
        label: 'Navratna & 9-Planet Jewellery',
        thumb: 'assets/yantra-gems.jpg',
        items: ['navratna-luxury-bracelet', 'ceylon-pukhraj', 'neelam-blue-sapphire', 'tiger-eye-rudraksha-bracelet']
      },
      {
        label: 'Daily Healing Bracelets',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['tiger-eye-rudraksha-bracelet', 'pyrite-dhan-bracelet', 'karungali-malai', 'sphatik-mala']
      },
      {
        label: 'Sacred 108-Bead Malas',
        thumb: 'assets/mala-bracelet.jpg',
        items: ['panch-mukhi-nepal-mala', 'sphatik-mala', 'karungali-malai', 'ek-mukhi-rudraksha']
      }
    ],
    puja: [
      {
        label: 'Royal Temple Gift Hampers',
        thumb: 'assets/hero-rudraksha.jpg',
        items: ['kashi-puja-box', 'meru-shri-yantra', 'panch-mukhi-nepal-mala', 'navratna-luxury-bracelet']
      },
      {
        label: 'Vaastu & Prosperity Yantras',
        thumb: 'assets/yantra-gems.jpg',
        items: ['meru-shri-yantra', 'pyrite-dhan-bracelet', 'sat-mukhi-rudraksha', 'kashi-puja-box']
      }
    ]
  };

  // Inject single shared Mega-Menu panel inside header
  const panel = document.createElement('div');
  panel.className = 'mega-menu-panel';
  panel.id = 'megaMenuPanel';
  panel.innerHTML = `<div class="container mega-menu-grid" id="megaMenuGrid"></div>`;
  header.appendChild(panel);

  const gridEl = document.getElementById('megaMenuGrid');
  let activeKey = null;
  let closeTimer = null;

  function formatINR(n) {
    return '₹' + n.toLocaleString('en-IN');
  }

  function renderMegaMenu(key, subIdx = 0) {
    const groups = MEGA_DATA[key];
    if (!groups) return;
    const currentGroup = groups[subIdx] || groups[0];
    const cards = currentGroup.items
      .map((id) => PRODUCTS.find((p) => p.id === id))
      .filter(Boolean);

    gridEl.innerHTML = `
      <div class="mega-left-list">
        ${groups
          .map(
            (g, i) => `
          <button class="mega-sub-btn ${i === subIdx ? 'active' : ''}" data-mega-sub="${i}">
            <img src="${g.thumb}" alt="${g.label}" />
            <span class="mega-sub-label">${g.label}</span>
            <span class="mega-arrow">&rsaquo;</span>
          </button>
        `
          )
          .join('')}
      </div>
      <div class="mega-right-grid">
        ${cards
          .map(
            (p) => `
          <a href="product.html?id=${p.id}" class="mega-prod-card">
            <div class="mega-prod-img-wrap">
              <img src="${p.image}" alt="${p.name}" />
            </div>
            <div class="mega-prod-title">${p.name}</div>
            <div class="mega-prod-price">${formatINR(p.price)}</div>
          </a>
        `
          )
          .join('')}
      </div>
    `;

    gridEl.querySelectorAll('.mega-sub-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        renderMegaMenu(key, Number(btn.dataset.megaSub));
      });
    });
  }

  function mapNavToKey(text) {
    const t = text.toLowerCase();
    if (t.includes('rudraksha')) return 'rudraksha';
    if (t.includes('energy')) return 'gemstone';
    if (t.includes('jewellery')) return 'bracelet';
    if (t.includes('gift')) return 'puja';
    return null;
  }

  const navItems = header.querySelectorAll('.main-nav .nav-item');
  navItems.forEach((item) => {
    const link = item.querySelector('.nav-link');
    if (!link) return;
    const key = mapNavToKey(link.textContent);
    if (!key) return;

    // Hide small fallback dropdown when full-width mega-menu handles it
    const oldDrop = item.querySelector('.nav-dropdown');
    if (oldDrop) oldDrop.style.display = 'none';

    item.addEventListener('mouseenter', () => {
      clearTimeout(closeTimer);
      activeKey = key;
      header.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('mega-active'));
      link.classList.add('mega-active');
      renderMegaMenu(key, 0);
      panel.classList.add('open');
    });

    item.addEventListener('mouseleave', () => {
      closeTimer = setTimeout(() => {
        panel.classList.remove('open');
        link.classList.remove('mega-active');
      }, 180);
    });
  });

  panel.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  panel.addEventListener('mouseleave', () => {
    closeTimer = setTimeout(() => {
      panel.classList.remove('open');
      header.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('mega-active'));
    }, 150);
  });
})();


/* ==========================================================
   10-ITEM CATEGORY RIBBON DROPDOWN INJECTOR
   ========================================================== */
(function () {
  const RIBBON_DROPDOWNS = {
    Rudraksha: [
      { label: 'Rudraksha Purpose & Rashi Finder', href: 'rudraksha.html' },
      { label: '1-Mukhi Kaju Rudraksha', href: 'product.html?id=ek-mukhi-rudraksha' },
      { label: '4-Mukhi Saraswati (Education)', href: 'product.html?id=char-mukhi-rudraksha' },
      { label: '5-Mukhi Nepal Japa Mala', href: 'product.html?id=panch-mukhi-nepal-mala' },
      { label: '7-Mukhi Mahalakshmi Bead', href: 'product.html?id=sat-mukhi-rudraksha' },
      { label: 'Gauri Shankar Rudraksha', href: 'product.html?id=gauri-shankar-rudraksha' }
    ],
    Gemstones: [
      { label: 'Yellow Sapphire (Pukhraj)', href: 'product.html?id=ceylon-pukhraj' },
      { label: 'Blue Sapphire (Neelam)', href: 'product.html?id=neelam-blue-sapphire' },
      { label: 'All Lab-Certified Gemstones', href: 'category.html?cat=gemstone' }
    ],
    Bracelets: [
      { label: 'Tiger Eye & 5-Mukhi Bracelet', href: 'product.html?id=tiger-eye-rudraksha-bracelet' },
      { label: 'Golden Pyrite Dhan-Yog', href: 'product.html?id=pyrite-dhan-bracelet' },
      { label: 'Royal Navratna Bracelet', href: 'product.html?id=navratna-luxury-bracelet' },
      { label: 'All Healing Bracelets', href: 'category.html?cat=bracelet' }
    ],
    Yantras: [
      { label: '3D Meru Shri Yantra', href: 'product.html?id=meru-shri-yantra' },
      { label: 'All Vaastu & Yantras', href: 'category.html?cat=yantra' }
    ],
    'Vastu Remedies': [
      { label: '3D Meru Shri Yantra (Panchdhatu)', href: 'product.html?id=meru-shri-yantra' },
      { label: 'Kashi Puja & Vastu Dhoop Set', href: 'product.html?id=kashi-puja-box' }
    ],
    'Crystals & Stones': [
      { label: 'Himalayan Sphatik Mala', href: 'product.html?id=sphatik-mala' },
      { label: 'Raw Golden Pyrite', href: 'product.html?id=pyrite-dhan-bracelet' },
      { label: 'Karungali (Ebony) Malai', href: 'product.html?id=karungali-malai' }
    ],
    Jewellery: [
      { label: 'Royal Navratna Panchdhatu', href: 'product.html?id=navratna-luxury-bracelet' },
      { label: 'All Spiritual Jewellery', href: 'category.html?cat=bracelet' }
    ],
    'Spiritual Items': [
      { label: 'Royal Kashi Puja Box', href: 'product.html?id=kashi-puja-box' },
      { label: 'All Puja Essentials', href: 'category.html?cat=puja' }
    ],
    Consultancy: [
      { label: 'Free 10-Min Kundli Consult', href: 'about.html#consultation' },
      { label: 'Kashi Prana Pratishtha Info', href: 'about.html#promise' }
    ],
    Calculators: [
      { label: 'All-in-One Spiritual Finder', href: 'finder.html' },
      { label: 'Numerology (Mulank & Bhagyank)', href: 'numerology.html' },
      { label: 'Name & DOB Rashi Finder', href: 'rashi.html' }
    ]
  };

  try {
    const customSub = localStorage.getItem('satvikurja_admin_subcats');
    if (customSub) Object.assign(RIBBON_DROPDOWNS, JSON.parse(customSub));
  } catch (_) {}

  const ribbonInner = document.querySelector('.sub-cat-inner');
  if (!ribbonInner) return;

  const links = Array.from(ribbonInner.querySelectorAll('a.sub-cat-link'));
  links.forEach((link) => {
    const text = link.textContent.replace(/[☸💎📿✡]/g, '').trim();
    const items = RIBBON_DROPDOWNS[text];
    if (!items) return;

    const wrap = document.createElement('div');
    wrap.className = 'sub-cat-item';
    link.parentNode.insertBefore(wrap, link);
    wrap.appendChild(link);

    const drop = document.createElement('div');
    drop.className = 'sub-cat-dropdown';
    drop.innerHTML = items.map((it) => `<a href="${it.href}">${it.label} <span>&rsaquo;</span></a>`).join('');
    wrap.appendChild(drop);
  });
})();
