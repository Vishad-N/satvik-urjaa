/* Homepage: products, cart, rashi picker, light parallax */
(function () {
  const $ = (id) => document.getElementById(id);
  const P = window.PRODUCTS || [];
  const find = (id) => P.find((p) => p.id === id);
  const inr = (n) => '₹' + n.toLocaleString('en-IN');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('satvikurja_cart') || '[]'); } catch (e) {}

  const best = ['panch-mukhi-nepal-mala', 'ek-mukhi-rudraksha', 'karungali-malai', 'pyrite-dhan-bracelet'];
  $('products').innerHTML = best.map(find).filter(Boolean).map((p) => `
    <article class="card"><a href="product.html?id=${p.id}"><img src="${p.image}" alt="${p.name}" loading="lazy"/></a>
    <div><h3><a href="product.html?id=${p.id}">${p.name}</a></h3><p class="price">${inr(p.price)}<s>${inr(p.mrp)}</s></p>
    <button class="add" data-add="${p.id}">Add to cart</button></div></article>`).join('');

  function render() {
    const rows = cart.map((e) => ({ ...e, p: find(e.id) })).filter((e) => e.p);
    $('count').textContent = rows.reduce((n, e) => n + e.qty, 0);
    $('items').innerHTML = rows.length ? rows.map((e) => `<div class="row"><img src="${e.p.image}" alt=""/><span>${e.p.name}<br/><b>${e.qty} × ${inr(e.p.price)}</b></span><button data-del="${e.id}">Remove</button></div>`).join('') : '<p>Your cart is empty.</p>';
    const total = rows.reduce((n, e) => n + e.qty * e.p.price, 0);
    $('cartFoot').innerHTML = rows.length ? `<p><b>Total: ${inr(total)}</b></p><p>Online ordering is not switched on yet.</p><button class="btn" id="copyOrder">Copy order list</button>` : '';
    try { localStorage.setItem('satvikurja_cart', JSON.stringify(cart)); } catch (e) {}
  }
  const toggle = (open) => document.body.classList.toggle('open', open);
  $('cartOpen').onclick = () => toggle(true);
  $('cartClose').onclick = $('shade').onclick = () => toggle(false);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.add) {
      const row = cart.find((r) => r.id === t.dataset.add);
      if (row) row.qty += 1; else cart.push({ id: t.dataset.add, qty: 1 });
      render(); toggle(true);
    } else if (t.dataset.del) {
      cart = cart.filter((r) => r.id !== t.dataset.del); render();
    } else if (t.id === 'copyOrder') {
      const text = cart.map((r) => find(r.id) && `${find(r.id).name} x ${r.qty}`).filter(Boolean).join('\n');
      navigator.clipboard.writeText(text).then(() => { t.textContent = 'Copied'; }, () => { t.textContent = 'Could not copy'; });
    }
  });
  render();

  const signs = [['♈','Mesh','Moonga (Red Coral)'],['♉','Vrishabh','Heera (Diamond)'],['♊','Mithun','Panna (Emerald)'],['♋','Kark','Moti (Pearl)'],['♌','Singh','Manik (Ruby)'],['♍','Kanya','Panna (Emerald)'],['♎','Tula','Heera (Diamond)'],['♏','Vrishchik','Moonga (Red Coral)'],['♐','Dhanu','Pukhraj (Yellow Sapphire)'],['♑','Makar','Neelam (Blue Sapphire)'],['♒','Kumbh','Neelam (Blue Sapphire)'],['♓','Meen','Pukhraj (Yellow Sapphire)']];
  $('signs').innerHTML = signs.map((s, i) => `<button type="button" data-sign="${i}"><span>${s[0]}</span>${s[1]}</button>`).join('');
  function pick(i) {
    [...$('signs').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    $('result').innerHTML = `<span><b>${signs[i][1]}</b> rashi ratna: <b>${signs[i][2]}</b>. Ask us before wearing any gemstone.</span><a class="btn" href="rashi.html">Full rashi finder</a>`;
  }
  $('signs').addEventListener('click', (e) => { const b = e.target.closest('[data-sign]'); if (b) pick(Number(b.dataset.sign)); });
  pick(0);

  if (still) return;
  const layers = document.querySelectorAll('[data-p]');
  const wheel = document.querySelector('.wheel');
  addEventListener('scroll', () => {
    if (scrollY > 900) return;
    layers.forEach((el) => { el.style.translate = `0 ${-scrollY * el.dataset.p}px`; });
    wheel.style.rotate = `${scrollY * 0.05}deg`;
  }, { passive: true });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => list.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.1 });
    document.querySelectorAll('.cats,.products,.purposes,.steps,.consult').forEach((el) => { el.classList.add('rise'); io.observe(el); });
  }
})();
