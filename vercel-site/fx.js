/* Dark product-offer banners + site-wide motion elements */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---- dark product banner: big photo + offer, auto sliding ---- */
  const all = (window.PRODUCTS || []).filter((p) => p.image && p.price);
  const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const off = (p) => (p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Real videos: add 'product-id': 'assets/reels/file.mp4' here (or a "reel" field on the product).
  const REEL_FILES = {};

  function reelBox(p) {
    const box = el('div', 'kxr');
    const file = p.reel || REEL_FILES[p.id];
    if (file) {
      const v = el('video');
      Object.assign(v, { src: file, poster: p.image, muted: true, loop: true, playsInline: true, preload: 'none' });
      box.append(v);
      return box;
    }
    const img = el('img'); img.src = p.image; img.alt = '';
    const bars = el('span', 'kxr-bars'); bars.append(el('i'), el('i'), el('i'));
    const scene = (top, bottom) => { const c = el('span', 'kxr-cap'); c.append(el('b', '', top), el('small', '', bottom)); return c; };
    box.append(img, bars,
      scene(p.name, p.origin || ''),
      scene(p.planet ? `ग्रह: ${p.planet}` : p.name, p.mantra || ''),
      scene(off(p) ? `${off(p)}% OFF • ${money(p.price)}` : money(p.price), 'अभी खरीदें'));
    return box;
  }

  function openReel(p) {
    const back = el('div', 'kxr-modal');
    back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', p.name);
    const big = reelBox(p); big.classList.add('play');
    const video = big.querySelector('video');
    if (video) { video.muted = false; video.controls = true; video.play().catch(() => {}); }
    const x = el('button', 'kxr-close', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    const buy = el('a', 'kxs-buy', 'अभी खरीदें'); buy.href = `product.html?id=${encodeURIComponent(p.id)}`;
    const wrap = el('div', 'kxr-wrap'); wrap.append(x, big, buy); back.append(wrap);
    const opener = document.activeElement;
    const close = () => { back.remove(); removeEventListener('keydown', key); opener?.focus(); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    x.onclick = close; back.onclick = (e) => { if (e.target === back) close(); };
    addEventListener('keydown', key);
    document.body.append(back); x.focus();
  }

  function slide(p) {
    const s = el('article', 'kxs-slide');
    const info = el('div', 'kxs-info');
    const price = el('div', 'kxs-price');
    price.append(el('b', '', money(p.price)));
    if (off(p)) price.append(el('s', '', money(p.mrp)), el('span', 'kxs-off', `${off(p)}% OFF`), el('em', '', `आप बचाते हैं ${money(p.mrp - p.price)}`));
    const buy = el('a', 'kxs-buy', 'अभी खरीदें');
    buy.href = `product.html?id=${encodeURIComponent(p.id)}`;
    info.append(el('span', 'kxs-tag', p.badge || p.origin || ''), el('h2', '', p.name), price, buy);
    const art = el('a', 'kxs-art');
    art.href = buy.href; art.setAttribute('aria-label', p.name);
    const img = el('img'); img.src = p.image; img.alt = p.name;
    art.append(img);
    const mini = el('button', 'kxr-open');
    mini.type = 'button'; mini.setAttribute('aria-label', `${p.name} की reel बड़ी देखें`);
    mini.append(reelBox(p), el('span', 'kxr-label', '▶ Reel देखें'));
    mini.onclick = () => openReel(p);
    s.append(info, art, mini);
    return s;
  }

  function slider(list, start) {
    const root = el('div', 'kxs');
    root.setAttribute('aria-roledescription', 'carousel');
    const slides = list.map(slide), nav = el('div', 'kxs-nav');
    const dots = list.map((p, i) => { const d = el('button', 'kxs-dot'); d.type = 'button'; const t = el('img'); t.src = p.image; t.alt = ''; d.append(t, el('span', '', p.name), el('i')); d.setAttribute('aria-label', p.name); d.onclick = () => go(i); return d; });
    const arrow = (t, label, step) => { const a = el('button', 'kxs-arrow', t); a.type = 'button'; a.setAttribute('aria-label', label); a.onclick = () => go(now + step); return a; };
    nav.append(arrow('‹', 'Previous', -1), ...dots, arrow('›', 'Next', 1));
    root.append(...slides, nav);
    let now = 0;
    function go(i) {
      now = (i + list.length) % list.length;
      slides.forEach((s, k) => {
        s.classList.toggle('on', k === now); s.inert = k !== now;
        s.querySelector('.kxr').classList.toggle('play', k === now);
        const v = s.querySelector('video');
        if (v) { if (k === now && !still) v.play().catch(() => {}); else v.pause(); }
      });
      dots.forEach((d, k) => { d.classList.toggle('on', k === now); d.setAttribute('aria-current', k === now); });
    }
    // the progress bar under the active product is the timer
    nav.addEventListener('animationend', () => go(now + 1));
    let x = null;
    root.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - x; if (Math.abs(d) > 45) go(now + (d < 0 ? 1 : -1)); }, { passive: true });
    new IntersectionObserver((es) => root.classList.toggle('paused', !es[0].isIntersecting)).observe(root);
    go(start || 0);
    return root;
  }

  const pickBy = (test) => { const found = all.filter(test); return (found.length >= 3 ? found : all).slice(0, 5); };
  const sets = [
    () => pickBy((p) => /rudraksha/i.test(p.category + p.name)),
    () => pickBy((p) => /gem|yantra|stone|crystal/i.test(p.category)),
    () => pickBy((p) => /mala|bracelet/i.test(p.category + p.name)),
  ];
  if (all.length) {
    document.querySelectorAll('.kx-parade').forEach((host, i) => {
      host.classList.add('kxs-host');
      host.replaceChildren(slider(sets[i % 3]()));
    });
    document.querySelectorAll('.page-banner').forEach((host, i) => {
      host.querySelector(':scope > .kx-layer-bg')?.remove();
      host.classList.add('kxs-host', 'kxs-page');
      const head = el('div', 'kxs-head');
      head.append(...host.children);
      host.replaceChildren(head, slider(sets[i % 3]()));
    });
  }

  /* ---- home finder: zodiac wheels, stars, halo ---- */
  const finder = document.querySelector('#rashi-finder .rashi-box');
  if (finder) {
    const deco = (cls) => { const d = el('div', cls); d.setAttribute('aria-hidden', 'true'); finder.prepend(d); return d; };
    ['kxf-left', 'kxf-right'].forEach((side) => {
      const wheel = deco(`kxf-wheel ${side}`);
      [...'♈♉♊♋♌♍♎♏♐♑♒♓'].forEach((sign, i) => {
        const b = el('b', '', sign + '\uFE0E'); b.style.setProperty('--a', `${i * 30}deg`); wheel.append(b);
      });
    });
    const sky = deco('kxf-stars');
    for (let i = 0; i < 40; i++) {
      const star = el('i');
      star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:-${Math.random() * 3}s;scale:${0.5 + Math.random()}`;
      sky.append(star);
    }
    finder.querySelector('.rashi-header').prepend(el('span', 'kxf-flag', '✦ तुरंत परिणाम ✦'));
  }

  /* ---- home hero: rotating products and headline ---- */
  const frame = document.querySelector('.hero .hero-image-frame');
  const main = frame && frame.querySelector('.hero-img');
  if (main && all.length && /hero-rudraksha/.test(main.getAttribute('src'))) {
    const seen = new Set();
    const list = all.filter((p) => !seen.has(p.image) && seen.add(p.image)).slice(0, 5);
    const card = frame.querySelector('.hero-floating-card');
    const stage = el('div', 'kxh-stage');
    main.before(stage); stage.append(main);
    const shots = list.map((p, i) => {
      const img = i ? el('img') : main;
      img.src = p.image; img.alt = p.name; img.classList.add('hero-img', 'kxh-shot');
      if (i) stage.append(img);
      return img;
    });
    const visual = frame.parentElement;
    const halo = el('i', 'kxh-halo'); halo.setAttribute('aria-hidden', 'true');
    visual.prepend(halo);
    const thumbs = el('div', 'kxh-thumbs');
    const buttons = list.map((p, i) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', p.name);
      const t = el('img'); t.src = p.image; t.alt = ''; b.append(t, el('i'));
      b.onclick = () => go(i); thumbs.append(b); return b;
    });
    visual.append(thumbs);
    const line = document.querySelector('.hero-title .text-gold-gradient');
    const lines = ['Energized for Destiny.', 'Picked for Your Rashi.', 'Delivered to Your Door.'];
    let now = 0, turn = 0;
    function go(i) {
      now = i % list.length;
      const p = list[now];
      shots.forEach((img, k) => img.classList.toggle('on', k === now));
      buttons.forEach((b, k) => b.classList.toggle('on', k === now));
      if (card) {
        const link = el('a', 'kxh-go', 'देखें →'); link.href = `product.html?id=${encodeURIComponent(p.id)}`;
        const price = el('span', 'price-tag', money(p.price));
        if (off(p)) price.append(el('em', '', `${off(p)}% OFF`));
        card.replaceChildren(el('span', 'badge-saffron', p.badge || 'Featured'), el('h4', '', p.name), el('p', '', p.origin || ''), price, link);
        if (!still) card.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' });
      }
    }
    go(0);
    if (!still) {
      // the active thumbnail's progress bar is the timer
      thumbs.addEventListener('animationend', () => {
        go(now + 1);
        if (line) {
          line.textContent = lines[++turn % lines.length];
          line.animate([{ opacity: 0, translate: '0 24%', filter: 'blur(4px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0)' }], { duration: 480, easing: 'cubic-bezier(.23,1,.32,1)' });
        }
      });
    }
    // trust numbers count up
    if (!still) document.querySelectorAll('.hero .trust-pill strong').forEach((node) => {
      const final = node.textContent, m = final.match(/^([\d,]+)(.*)$/);
      if (!m) return;
      const goal = +m[1].replace(/,/g, ''), t0 = performance.now();
      (function count(t) {
        const k = Math.min(1, (t - t0) / 1800);
        node.textContent = k === 1 ? final : Math.round(goal * (1 - (1 - k) ** 3)).toLocaleString('en-US') + m[2];
        if (k < 1) requestAnimationFrame(count);
      })(t0);
    });
  }

  /* ---- product page: new layout, reel, sticky buy bar ---- */
  function buildPdp() {
    const hero = document.getElementById('pdpHero');
    const info = hero && hero.querySelector('.pdp-info');
    const title = info && info.querySelector('.pdp-title');
    const p = title && all.find((x) => x.name === title.textContent.trim());
    if (!p || document.body.classList.contains('kx-pdp')) return;
    document.body.classList.add('kx-pdp');

    const q = (sel) => [...info.querySelectorAll(`:scope > ${sel}`)];
    const options = q('.pdp-option-block'); // variant, gotra, pincode
    const origin = q('.pdp-origin-row')[0], desc = q('.pdp-short-desc')[0], buyRow = q('.pdp-buy-row')[0];
    const accordion = q('.pdp-accordion')[0], guarantees = q('.pdp-guarantees')[0];
    const similar = hero.querySelector('.pdp-siblings-block'), compare = hero.querySelector('.pdp-compare-card');

    origin.querySelector('.section-kicker').textContent = p.badge || p.origin;
    const rating = origin.querySelector('.pdp-rating-pill');
    rating.onclick = () => document.getElementById('pdpReviews').scrollIntoView({ behavior: still ? 'auto' : 'smooth' });

    // offer stays folded until asked for
    const ticket = document.getElementById('pdpOfferTicket'), toggle = document.getElementById('offerToggleBtn');
    if (ticket) { ticket.style.display = 'none'; toggle.textContent = 'View offer ▼'; }

    const delivery = el('div', 'kxp-delivery');
    delivery.append(options[2], guarantees);
    info.append(title, origin, ...q('.pdp-live-viewers'), ...q('.pdp-price-box'), options[0], ...q('.pdp-payday-wrap'), buyRow,
      delivery, options[1]);
    if (similar) info.append(similar);
    info.append(...q('.pdp-action-cards'), ...q('button'), ...q('.pdp-trust-marquee'));

    // everything long lives below: story, videos, then folded sections
    const more = el('div', 'kxp-more');
    const about = el('section', 'kxp-about');
    about.append(el('h2', '', 'इस product के बारे में'), desc);

    const watch = el('section', 'kxp-watchshop'), row = el('div', 'kxp-reels');
    const others = [...all.filter((x) => x.category === p.category && x !== p), ...all.filter((x) => x.category !== p.category)];
    [p, ...others.slice(0, 3)].forEach((x) => {
      const card = el('button', 'kxp-card'); card.type = 'button'; card.setAttribute('aria-label', `${x.name} की reel देखें`);
      const box = reelBox(x); if (!still) box.classList.add('play');
      const cap = el('span', 'kxp-cap'); cap.append(el('span', '', x.name), el('b', '', money(x.price)));
      card.append(box, el('i', 'kxp-play', '▶'), cap);
      card.onclick = () => openReel(x);
      const v = box.querySelector('video'); if (v && !still) v.play().catch(() => {});
      row.append(card);
    });
    watch.append(el('h2', '', 'Watch and Shop'), row);

    const fold = (name, node) => {
      if (!node) return;
      const item = el('div', 'pdp-acc-item'), btn = el('button', 'pdp-acc-btn'), body = el('div', 'pdp-acc-body');
      btn.type = 'button'; btn.append(name + ' ', el('span', '', '+'));
      body.append(node); item.append(btn, body); accordion.append(item);
    };
    const mantra = q('.pdp-mantra-strip')[0];
    if (mantra) accordion.children[2].querySelector('.pdp-acc-body').append(mantra);
    fold('Origin, ज्योतिष और धारण विधि (विस्तार से)', document.getElementById('pdpDiscussion'));
    fold('Satvik Urja और दूसरे brands', compare);
    more.append(about, watch, accordion);
    hero.after(more);

    // photo: counter and finger swipe
    const gallery = hero.querySelector('.pdp-gallery');
    const wrap = document.getElementById('pdpMainImgWrap'), img = document.getElementById('pdpMainImg');
    const thumbs = [...gallery.querySelectorAll('.pdp-thumb')];
    const count = el('span', 'kxp-count'); wrap.append(count);
    const at = () => Math.max(0, thumbs.findIndex((t) => t.classList.contains('active')));
    const show = () => { count.textContent = `${at() + 1} / ${thumbs.length}`; };
    const go = (step) => thumbs[(at() + step + thumbs.length) % thumbs.length].click();
    const prev = document.getElementById('pdpPrevImgBtn'), next = document.getElementById('pdpNextImgBtn');
    prev.onclick = next.onclick = null;
    [[prev, -1], [next, 1]].forEach(([btn, step]) => btn.addEventListener('click', (e) => { e.stopImmediatePropagation(); go(step); }, true));
    let x0 = null;
    wrap.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    wrap.addEventListener('touchend', (e) => {
      const d = x0 == null ? 0 : e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(d) > 45) go(d < 0 ? 1 : -1);
    }, { passive: true });
    new MutationObserver(() => {
      setTimeout(show);
      if (!still) img.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300 });
    }).observe(img, { attributes: true, attributeFilter: ['src'] });
    show();

    // bottom bar with Buy Now, on every screen size
    const bar = el('div', 'kxp-bar');
    const thumb = el('img'); thumb.src = p.image; thumb.alt = '';
    const price = el('div', 'kxp-barinfo'), line = el('span');
    line.append(el('b', '', money(p.price)));
    if (off(p)) line.append(el('s', '', money(p.mrp)), el('em', '', `${off(p)}% OFF`));
    price.append(el('span', 'kxp-barname', p.name), line);
    const add = el('button', 'kxp-add', 'Add to Cart'); add.type = 'button'; add.onclick = () => window.addPdpToCart();
    const buy = el('button', 'kxp-buy', 'Buy Now'); buy.type = 'button'; buy.onclick = () => window.buyNowPdp();
    bar.append(el('p', 'kxp-strip', 'हर order के साथ Free Kashi Prana Pratishtha'), thumb, price, add, buy);
    document.body.append(bar);
    buyRow.querySelector('.pdp-add-btn').textContent = 'Add to Cart';
  }
  if (document.getElementById('pdpHero')) {
    if (document.getElementById('pdpMainImg')) buildPdp();
    else document.addEventListener('DOMContentLoaded', () => setTimeout(buildPdp));
  }

  /* ---- reels row: arrows to scroll sideways ---- */
  const rail = document.getElementById('reelsGrid');
  if (rail) {
    const box = el('div', 'kx-rail'); rail.before(box); box.append(rail);
    const [prev, next] = [['prev', '‹', -1, 'पिछली reels'], ['next', '›', 1, 'अगली reels']].map(([cls, sign, step, label]) => {
      const b = el('button', `kx-arrow ${cls}`, sign); b.type = 'button'; b.setAttribute('aria-label', label);
      b.onclick = () => rail.scrollBy({ left: step * rail.clientWidth * 0.8, behavior: still ? 'auto' : 'smooth' });
      box.append(b); return b;
    });
    const sync = () => { prev.disabled = rail.scrollLeft < 5; next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 5; };
    rail.addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); addEventListener('load', sync);
    new MutationObserver(sync).observe(rail, { childList: true }); setTimeout(sync, 300);
  }

  if (still) return;

  /* ---- motion elements ---- */
  const hero = document.querySelector('.hero');
  if (hero) {
    const items = ['ॐ Lab-certified Rudraksha', '✦ Vedic gemstones', '🪔 Kashi Prana Pratishtha', '✦ Insured express delivery', 'ॐ Free consultation'];
    const run = items.map((t) => `<span>${t}</span>`).join('');
    const bar = document.createElement('div');
    bar.className = 'kx-marquee';
    bar.innerHTML = `<div>${run}${run}</div><div aria-hidden="true">${run}${run}</div>`;
    hero.after(bar);
  }
  document.querySelectorAll('.section-header').forEach((el) => {
    const m = document.createElement('i'); m.className = 'kx-chakra'; m.setAttribute('aria-hidden', 'true'); el.prepend(m);
  });
  // cards arrive one by one
  const io = new IntersectionObserver((es) => {
    es.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.animate([{ opacity: 0, translate: '0 46px', scale: 0.93 }, { opacity: 1, translate: '0 0', scale: 1 }],
        { duration: 650, delay: i * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      io.unobserve(e.target);
    });
  }, { threshold: 0.08 });
  const watched = new WeakSet();
  const watch = () => document.querySelectorAll('.product-card, .promise-grid > *, .testimonials-grid > *, .videos-grid > *').forEach((el) => {
    if (!watched.has(el)) { watched.add(el); io.observe(el); }
  });
  watch();
  new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  // product photo flies to the bag
  document.addEventListener('click', (e) => {
    const button = e.target.closest('.btn-add-cart, .pdp-add-btn');
    const bag = document.getElementById('cartTriggerBtn');
    if (!button || !bag) return;
    const card = button.closest('.product-card');
    const img = card ? card.querySelector('img') : document.querySelector('.pdp-hero-grid img');
    if (!img) return;
    const a = img.getBoundingClientRect(), b = bag.getBoundingClientRect();
    const fly = document.createElement('img');
    fly.src = img.src; fly.className = 'kx-fly'; fly.alt = '';
    fly.style.left = `${a.left + a.width / 2 - 40}px`; fly.style.top = `${a.top + a.height / 2 - 40}px`;
    document.body.appendChild(fly);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    fly.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 120}px) scale(.8) rotate(160deg)` }, { transform: `translate(${dx}px,${dy}px) scale(.2) rotate(360deg)` }],
      { duration: 850, easing: 'ease-in-out' }).onfinish = () => {
      fly.remove();
      bag.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 0.92 }, { scale: 1 }], { duration: 420 });
    };
  }, true);

  // consultation banner: the Kundli draws itself once, when it is first seen
  const kundli = document.querySelector('.kundli');
  if (kundli && !still) {
    kundli.classList.add('wait');
    new IntersectionObserver((es, io) => {
      if (!es.some((e) => e.isIntersecting)) return;
      kundli.classList.remove('wait'); io.disconnect();
    }, { threshold: 0.3 }).observe(kundli);
  }
})();
