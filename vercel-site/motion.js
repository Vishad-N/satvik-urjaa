/* Parallax engine: eased, transform-only, and only for what is on screen */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items = [];
  const phone = () => innerWidth < 760;
  const seen = new WeakSet();

  // speed: pixels of drift per pixel the element is away from the middle of the screen
  function add(el, speed, frame) {
    if (!el || seen.has(el)) return;
    seen.add(el);
    items.push({ el, frame: frame || el, speed, now: 0 });
  }
  function background(host, image) {
    if (!host || host.querySelector(':scope > .kx-layer-bg')) return;
    host.classList.add('kx-host');
    const layer = document.createElement('div');
    layer.className = 'kx-layer-bg';
    layer.setAttribute('aria-hidden', 'true');
    if (image) layer.style.backgroundImage = image;
    host.prepend(layer);
    add(layer, -0.28, host);
  }

  // banners
  document.querySelectorAll('.page-banner').forEach((b) => background(b));
  document.querySelectorAll('.kx-parade').forEach((b) => {
    background(b, `linear-gradient(rgba(22, 22, 22,.45),rgba(22, 22, 22,.7)),url(assets/${b.dataset.img})`);
    add(b.querySelector('.kx-words'), 0.14, b);
  });

  // pictures that drift inside their own frame
  function pictures() {
    document.querySelectorAll('.product-media img, .spotlight-hero-card img, .consult-visual img, .video-card img, .pdp-wide-banner img:not(.pdp-banner-om), .pdp-mini-banner img, .astro-arch-img-wrap img')
      .forEach((img) => {
        if (seen.has(img)) return;
        img.dataset.kx = '1';
        img.parentElement.classList.add('kx-zoom');
        add(img, -0.05, img.parentElement);
      });
  }
  pictures();
  // product lists are redrawn when a filter is used
  new MutationObserver(pictures).observe(document.body, { childList: true, subtree: true });

  // headings and grids move at slightly different depths
  document.querySelectorAll('.section-header').forEach((el) => add(el, 0.06));
  add(document.querySelector('.consult-text'), 0.08);

  const hero = document.querySelector('.hero');
  const heroLayers = hero ? [['.hero-temple', 0.3], ['.hero-visual', 0.14], ['.hero-floating-card', -0.16], ['.hero-content', -0.07]]
    .map(([q, k]) => ({ el: hero.querySelector(q), k, now: 0 })).filter((l) => l.el) : [];

  let running = false;
  function tick() {
    let moving = false;
    const h = innerHeight;
    const soft = phone() ? 0.55 : 1;
    // read every position first, then write, so the page is laid out once per frame
    const goals = items.map((it) => {
      if (!it.el.isConnected) return null;
      const r = it.frame.getBoundingClientRect();
      if (r.bottom < -200 || r.top > h + 200 || !r.height) return null;
      const limit = it.frame === it.el ? 40 : r.height * (it.el.dataset.kx ? 0.08 : 0.28);
      return Math.max(-limit, Math.min(limit, (r.top + r.height / 2 - h / 2) * it.speed * soft));
    });
    items.forEach((it, i) => {
      // an element's own shift is part of its measured position, so take it out again
      let goal = goals[i];
      if (goal === null) return;
      if (it.frame === it.el) goal = (goal - it.now * it.speed) || 0;
      const gap = goal - it.now;
      if (Math.abs(gap) < 0.3) return;
      it.now += gap * 0.12;
      it.el.style.translate = `0 ${it.now.toFixed(1)}px`;
      moving = true;
    });
    heroLayers.forEach((l) => {
      const goal = Math.min(scrollY, 1000) * l.k * soft * (phone() ? 0.4 : 1);
      const gap = goal - l.now;
      if (Math.abs(gap) < 0.3) return;
      l.now += gap * 0.12;
      l.el.style.translate = `0 ${l.now.toFixed(1)}px`;
      moving = true;
    });
    running = moving;
    if (moving) requestAnimationFrame(tick);
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  addEventListener('load', wake);
  wake();

  const visual = hero && hero.querySelector('.hero-visual');
  if (visual && matchMedia('(pointer: fine)').matches) {
    const diya = hero.querySelector('.hero-diya');
    hero.addEventListener('pointerleave', () => diya.classList.remove('lit'));
    hero.addEventListener('pointermove', (e) => {
      const room = diya.getBoundingClientRect();
      diya.style.setProperty('--mx', `${e.clientX - room.left}px`);
      diya.style.setProperty('--my', `${e.clientY - room.top}px`);
      diya.classList.add('lit');
      visual.style.setProperty('--ry', `${(e.clientX / innerWidth - 0.5) * 4}deg`);
      visual.style.setProperty('--rx', `${(0.5 - e.clientY / innerHeight) * 3}deg`);
    });
  }
})();

// Button hovers: the second colour starts where the pointer comes in and closes where it goes out (theme.css)
for (const type of ['pointerover', 'pointerout']) {
  document.addEventListener(type, (e) => {
    const button = e.pointerType === 'mouse' && e.target.closest?.('button, a');
    if (!button || button.contains(e.relatedTarget)) return;
    const box = button.getBoundingClientRect();
    button.style.setProperty('--x', `${e.clientX - box.left}px`);
    button.style.setProperty('--y', `${e.clientY - box.top}px`);
  });
}
