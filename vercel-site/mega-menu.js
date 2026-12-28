/* ==========================================================
   SATVIK URJA — Full-Width Luxury Mega-Menu Controller
   ========================================================== */

/* 0. ADMIN LIVE MENU SYNC (Runs FIRST so Mega-Menu & Sub-Dropdowns attach after) */
(function () {
  try {
    const raw = window.siteStore('satvikurja_admin_menus');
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
  const bar = header?.querySelector('.header-inner');
  if (!bar) return;

  // nav: the word that finds the menu's link in the top row
  const MENUS = [
    {
      nav: 'rudraksha',
      all: 'All Rudraksha',
      groups: [
        { label: 'Nepal Ek-Mukhi & Rare Beads', icon: 'categories/rudraksha', items: ['ek-mukhi-rudraksha', 'gauri-shankar-rudraksha', 'char-mukhi-rudraksha', 'sat-mukhi-rudraksha'] },
        { label: 'Siddha Rudraksha Japa Malas', icon: 'categories/karungali', items: ['panch-mukhi-nepal-mala', 'sphatik-mala', 'karungali-malai', 'ek-mukhi-rudraksha'] },
        { label: 'Shani & Lakshmi Rudraksha', icon: 'seek/saturn', items: ['sat-mukhi-rudraksha', 'meru-shri-yantra', 'neelam-blue-sapphire', 'panch-mukhi-nepal-mala'] }
      ]
    },
    {
      nav: 'energy',
      all: 'All Energy Stones',
      groups: [
        { label: 'Pyrite & Dhan-Yog Wearables', icon: 'seek/pyrite', items: ['pyrite-dhan-bracelet', 'tiger-eye-rudraksha-bracelet', 'navratna-luxury-bracelet', 'meru-shri-yantra'] },
        { label: 'Ceylon Pukhraj & Neelam', icon: 'categories/gemstones', items: ['ceylon-pukhraj', 'neelam-blue-sapphire', 'navratna-luxury-bracelet', 'sat-mukhi-rudraksha'] },
        { label: 'Tiger Eye Power Wearables', icon: 'seek/tiger-eye', items: ['tiger-eye-rudraksha-bracelet', 'karungali-malai', 'pyrite-dhan-bracelet', 'ek-mukhi-rudraksha'] },
        { label: 'Sphatik & Cooling Crystals', icon: 'categories/crystals', items: ['sphatik-mala', 'panch-mukhi-nepal-mala', 'navratna-luxury-bracelet', 'kashi-puja-box'] }
      ]
    },
    {
      nav: 'jewellery',
      all: 'All Spiritual Jewellery',
      groups: [
        { label: 'Navratna & 9-Planet Jewellery', icon: 'categories/jewellery', items: ['navratna-luxury-bracelet', 'ceylon-pukhraj', 'neelam-blue-sapphire', 'tiger-eye-rudraksha-bracelet'] },
        { label: 'Daily Healing Bracelets', icon: 'categories/bracelets', items: ['tiger-eye-rudraksha-bracelet', 'pyrite-dhan-bracelet', 'karungali-malai', 'sphatik-mala'] },
        { label: 'Sacred 108-Bead Malas', icon: 'categories/karungali', items: ['panch-mukhi-nepal-mala', 'sphatik-mala', 'karungali-malai', 'ek-mukhi-rudraksha'] }
      ]
    },
    {
      nav: 'gift',
      all: 'All Gift Hampers',
      groups: [
        { label: 'Royal Temple Gift Hampers', icon: 'categories/puja', items: ['kashi-puja-box', 'meru-shri-yantra', 'panch-mukhi-nepal-mala', 'navratna-luxury-bracelet'] },
        { label: 'Vaastu & Prosperity Yantras', icon: 'categories/yantras', items: ['meru-shri-yantra', 'pyrite-dhan-bracelet', 'sat-mukhi-rudraksha', 'kashi-puja-box'] }
      ]
    }
  ];

  const money = (n) => '₹' + n.toLocaleString('en-IN');
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  // One panel for all four menus. It hangs from the white row and covers the dark bar,
  // so the mouse never crosses that bar's own dropdowns on the way down.
  const panel = document.createElement('div');
  panel.className = 'mega-menu-panel';
  panel.id = 'megaMenuPanel';
  panel.innerHTML = `
    <div class="container mega-menu-grid">
      <div class="mega-side"><div class="mega-groups"></div><a class="mega-all"></a><a class="mega-help" href="finder.html">Not sure? Find yours by rashi</a></div>
      <div class="mega-prods"></div>
    </div>`;
  bar.after(panel);
  const shade = document.createElement('div');
  shade.className = 'mega-shade';
  document.body.append(shade);
  const groupsEl = panel.querySelector('.mega-groups');
  const allEl = panel.querySelector('.mega-all');
  const prodsEl = panel.querySelector('.mega-prods');

  let current = null; // { menu, link } while open
  let timer = null;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  function showGroup(menu, at) {
    const buttons = [...groupsEl.children];
    if (buttons[at].getAttribute('aria-pressed') === 'true') return;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === at));
    prodsEl.innerHTML = menu.groups[at].items
      .map((id) => PRODUCTS.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => `
        <a class="mega-prod" href="product.html?id=${p.id}">
          <span class="mega-photo"><img src="${cardPhoto(p)}" alt="" /></span>
          <strong>${p.name}</strong>
          <span class="mega-price"><b>${money(p.price)}</b>${p.mrp > p.price ? ` <s>${money(p.mrp)}</s>` : ''}</span>
        </a>`)
      .join('');
  }

  function open(menu, link) {
    clearTimeout(timer);
    if (current?.menu === menu) return;
    current?.link.classList.remove('mega-active');
    current?.link.setAttribute('aria-expanded', 'false');
    current = { menu, link };
    link.classList.add('mega-active');
    link.setAttribute('aria-expanded', 'true');
    groupsEl.innerHTML = menu.groups
      .map((g) => `<button type="button" class="mega-group"><img src="assets/${g.icon}.svg" alt="" width="44" height="44" /><span>${g.label}</span></button>`)
      .join('');
    allEl.href = link.href;
    allEl.innerHTML = `${menu.all} ${arrow}`;
    showGroup(menu, 0);
    panel.classList.add('open');
    shade.classList.add('open');
  }

  function close() {
    clearTimeout(timer);
    if (!current) return;
    current.link.classList.remove('mega-active');
    current.link.setAttribute('aria-expanded', 'false');
    current = null;
    panel.classList.remove('open');
    shade.classList.remove('open');
  }

  groupsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.mega-group');
    if (b) showGroup(current.menu, [...groupsEl.children].indexOf(b));
  });
  groupsEl.addEventListener('mouseover', (e) => {
    const b = e.target.closest('.mega-group');
    // a short rest, so a mouse on its way to the products does not change them
    if (b) later(() => current && showGroup(current.menu, [...groupsEl.children].indexOf(b)), 70);
  });

  header.querySelectorAll('.main-nav .nav-item').forEach((item) => {
    const link = item.querySelector('.nav-link');
    const menu = link && MENUS.find((m) => link.textContent.toLowerCase().includes(m.nav));
    if (!menu) {
      item.addEventListener('mouseenter', close);
      return;
    }
    item.querySelector('.nav-dropdown')?.remove(); // the big menu replaces the small one
    link.setAttribute('aria-expanded', 'false');
    link.setAttribute('aria-controls', panel.id);

    item.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') later(() => open(menu, link), current ? 0 : 90);
    });
    item.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') later(close, 200); });
    // a finger has no hover: the first tap opens the menu, the second follows the link
    let touch = false;
    link.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; });
    link.addEventListener('click', (e) => {
      if (touch && current?.menu !== menu) { e.preventDefault(); open(menu, link); }
    });
    link.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      open(menu, link);
      groupsEl.firstElementChild.focus();
    });
  });

  panel.addEventListener('pointerenter', () => clearTimeout(timer));
  panel.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') later(close, 200); });
  shade.addEventListener('click', close);
  panel.addEventListener('focusout', (e) => { if (e.relatedTarget && !panel.contains(e.relatedTarget)) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !current) return;
    const { link } = current;
    if (panel.contains(document.activeElement)) link.focus();
    close();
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
    const customSub = window.siteStore('satvikurja_admin_subcats');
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
