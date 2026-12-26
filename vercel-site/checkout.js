/* ==========================================================
   SATVIK URJA — Razorpay checkout (works on every page)
   Takes over every "Proceed to Sacred Checkout" button.
   Server side: /api/v1/orders when the page's prices come from the API
   (window.CATALOG), otherwise the Vercel functions.
   ========================================================== */
(function () {
  const CART_KEY = 'satvikurja_cart';
  const DETAILS_KEY = 'satvikurja_checkout_details';
  const RZP_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

  const readJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || '') || fb; } catch (e) { return fb; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  function cartLines() {
    const prods = window.PRODUCTS || [];
    return readJSON(CART_KEY, [])
      .map((c) => ({ c, p: prods.find((p) => p.id === c.id) }))
      .filter(({ c, p }) => p && Number(p.price) > 0 && (!c.variant || (p.variants || []).includes(c.variant)))
      .map(({ c, p }) => ({ variant: c.variant || (p.variants || [])[0] || '', id: p.id, name: p.name, price: Number(p.price), qty: Math.max(1, parseInt(c.qty, 10) || 1), image: p.image }));
  }

  let rzpLoading = null;
  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    if (!rzpLoading) {
      rzpLoading = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = RZP_SRC; s.async = true;
        s.onload = resolve;
        s.onerror = () => { rzpLoading = null; reject(new Error('load')); };
        document.head.appendChild(s);
      });
    }
    return rzpLoading;
  }

  // Loads the current product list; the unique address gets past every cache.
  function refreshCatalog() {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = '/api/v1/catalog.js?t=' + Date.now();
      s.onload = () => { window.PRODUCTS = window.CATALOG.products; resolve(); };
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }

  /* ---------- styles ---------- */
  const css = `
  .suco-back{position:fixed;inset:0;z-index:99990;background:rgba(20,20,20,.62);display:flex;align-items:flex-start;justify-content:center;padding:24px 14px;overflow-y:auto}
  .suco{background:#fff;color:#1C1C1C;width:100%;max-width:560px;border-radius:18px;box-shadow:0 30px 80px rgba(0,0,0,.35);font-family:inherit;position:relative;margin:auto 0}
  .suco-head{padding:20px 22px 14px;border-bottom:1px solid #E6E7EA}
  .suco-head h2{margin:0;font-size:1.3rem;line-height:1.2;color:#1C1C1C}
  .suco-head p{margin:6px 0 0;font-size:.88rem;color:#5F6166}
  .suco-x{position:absolute;top:12px;right:12px;width:40px;height:40px;border-radius:50%;border:0;background:#F4F5F7;color:#1C1C1C;font-size:1.3rem;cursor:pointer}
  .suco-body{padding:16px 22px 22px}
  .suco-items{list-style:none;margin:0 0 14px;padding:0;border:1px solid #E6E7EA;border-radius:12px;overflow:hidden}
  .suco-items li{display:flex;gap:10px;align-items:center;padding:10px 12px;border-bottom:1px solid #E6E7EA;font-size:.9rem}
  .suco-items li:last-child{border-bottom:0}
  .suco-items img{width:40px;height:40px;border-radius:8px;object-fit:cover;flex:none}
  .suco-items .n{flex:1;min-width:0}.suco-items .q{color:#5F6166;font-size:.8rem}
  .suco-total{display:flex;justify-content:space-between;align-items:baseline;background:#F4F5F7;border-radius:12px;padding:12px 14px;margin-bottom:16px;font-weight:700}
  .suco-total span:last-child{font-size:1.25rem}
  .suco-total small{display:block;font-weight:500;color:#5F6166;font-size:.78rem}
  .suco form{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .suco label{display:flex;flex-direction:column;gap:4px;font-size:.8rem;font-weight:600;color:#3A3B3F}
  .suco label.full{grid-column:1/-1}
  .suco input,.suco textarea{font:inherit;font-size:16px;padding:11px 12px;border:1px solid #D5D7DC;border-radius:10px;background:#fff;color:#1C1C1C;width:100%}
  .suco input:focus,.suco textarea:focus{outline:2px solid #F4DB18;outline-offset:1px;border-color:#1C1C1C}
  .suco-pay{grid-column:1/-1;margin-top:6px;min-height:50px;border:0;border-radius:999px;background:#F4DB18;color:#1C1C1C;font:inherit;font-weight:800;font-size:1rem;cursor:pointer;box-shadow:0 8px 22px rgba(244,219,24,.35)}
  .suco-pay:hover{background:#E2C800}.suco-pay:disabled{opacity:.6;cursor:wait}
  .suco-err{grid-column:1/-1;margin:0;color:#B3261E;font-size:.86rem;min-height:1em}
  .suco-safe{grid-column:1/-1;margin:0;text-align:center;color:#5F6166;font-size:.78rem}
  .suco-safe a{color:#1C1C1C;font-weight:600;text-decoration:underline}
  .suco-done{text-align:center;padding:30px 22px}
  .suco-done .om{font-size:2.6rem;line-height:1;margin-bottom:8px}
  .suco-done h2{margin:0 0 8px;font-size:1.35rem}
  .suco-done p{color:#5F6166;margin:0 0 6px}
  .suco-done code{background:#F4F5F7;padding:2px 6px;border-radius:6px;font-size:.85rem}
  @media(max-width:520px){.suco form{grid-template-columns:1fr}.suco-back{padding:0;align-items:stretch}.suco{border-radius:0;min-height:100%}}
  `;
  function ensureStyle() {
    if (document.getElementById('suco-style')) return;
    const st = document.createElement('style'); st.id = 'suco-style'; st.textContent = css; document.head.appendChild(st);
  }

  let back = null;
  function close() { if (back) { back.remove(); back = null; document.body.style.overflow = ''; } }
  function shell(inner) {
    ensureStyle(); close();
    back = document.createElement('div');
    back.className = 'suco-back';
    back.innerHTML = `<div class="suco" role="dialog" aria-modal="true" aria-labelledby="sucoTitle"><button type="button" class="suco-x" aria-label="Close">×</button>${inner}</div>`;
    back.addEventListener('click', (e) => { if (e.target === back || e.target.classList.contains('suco-x')) close(); });
    document.body.appendChild(back);
    document.body.style.overflow = 'hidden';
    return back.querySelector('.suco');
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  function closeCartDrawer() {
    ['cartDrawer', 'cartBackdrop'].forEach((id) => document.getElementById(id)?.classList.remove('open'));
  }

  /* ---------- checkout form ---------- */
  function openCheckout(message) {
    const lines = cartLines();
    if (!lines.length) { close(); toast(message || 'Your Sacred Bag is empty.'); return; }
    closeCartDrawer();
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const d = readJSON(DETAILS_KEY, {});
    const box = shell(`
      <div class="suco-head">
        <h2 id="sucoTitle">Complete your order</h2>
        <p>Enter delivery details, then pay securely with UPI, card, net banking or wallet through Razorpay.</p>
      </div>
      <div class="suco-body">
        <ul class="suco-items">${lines.map((l) => `
          <li>${l.image ? `<img src="${esc(l.image)}" alt="">` : ''}<div class="n">${esc(l.name)}${l.variant ? `<div class="q">${esc(l.variant)}</div>` : ''}<div class="q">Qty ${l.qty} × ${inr(l.price)}</div></div><strong>${inr(l.price * l.qty)}</strong></li>`).join('')}
        </ul>
        <div class="suco-total"><span>Total to pay<small>Free insured delivery</small></span><span>${inr(total)}</span></div>
        <form id="sucoForm" novalidate>
          <label class="full">Full name (for Sankalp)<input id="suName" name="name" autocomplete="name" required value="${esc(d.name)}"></label>
          <label>Mobile / WhatsApp<input id="suPhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" required value="${esc(d.phone)}"></label>
          <label>Email (for receipt)<input id="suEmail" name="email" type="email" autocomplete="email" value="${esc(d.email)}"></label>
          <label class="full">Address (house, street, area)<textarea id="suAddress" name="address" rows="2" autocomplete="street-address" required>${esc(d.address)}</textarea></label>
          <label>Pincode<input id="suPin" name="pincode" inputmode="numeric" maxlength="6" autocomplete="postal-code" required value="${esc(d.pincode)}"></label>
          <label>City<input id="suCity" name="city" autocomplete="address-level2" required value="${esc(d.city)}"></label>
          <label>State<input id="suState" name="state" autocomplete="address-level1" required value="${esc(d.state)}"></label>
          <label>Gotra (optional)<input id="suGotra" name="gotra" value="${esc(d.gotra)}"></label>
          <p class="suco-err" id="sucoErr" role="alert"></p>
          <button type="submit" class="suco-pay" id="sucoPay">Pay ${inr(total)} securely</button>
          <p class="suco-safe">By paying you agree to our <a href="terms.html" target="_blank">Terms</a>, <a href="refunds.html" target="_blank">Refund Policy</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</p>
          <p class="suco-safe">🔒 Payments are processed by Razorpay. We never see your card or UPI PIN.</p>
        </form>
      </div>`);
    box.querySelector('#sucoForm').addEventListener('submit', (e) => { e.preventDefault(); pay(box, lines); });
    if (message) box.querySelector('#sucoErr').textContent = message;
    setTimeout(() => box.querySelector('#suName')?.focus(), 50);
  }

  async function pay(box, lines) {
    const f = box.querySelector('#sucoForm');
    const err = box.querySelector('#sucoErr');
    const btn = box.querySelector('#sucoPay');
    const v = (id) => (box.querySelector('#' + id)?.value || '').trim();
    const customer = { name: v('suName'), phone: v('suPhone'), email: v('suEmail'), address: v('suAddress'), pincode: v('suPin'), city: v('suCity'), state: v('suState'), gotra: v('suGotra') };

    err.textContent = '';
    if (!customer.name) return fail('Please enter your name.', 'suName');
    if (customer.phone.replace(/\D/g, '').length < 10) return fail('Please enter a 10-digit mobile number.', 'suPhone');
    if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return fail('Please check your email address.', 'suEmail');
    if (!customer.address) return fail('Please enter your delivery address.', 'suAddress');
    if (!/^\d{6}$/.test(customer.pincode)) return fail('Please enter a 6-digit pincode.', 'suPin');
    if (!customer.city || !customer.state) return fail('Please enter city and state.', customer.city ? 'suState' : 'suCity');
    writeJSON(DETAILS_KEY, customer);

    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Opening secure payment…';
    try {
      await loadRazorpay().catch(() => { throw new Error('Could not load Razorpay. Please check your internet and try again.'); });
      // the server that charges must be the one whose prices the page shows
      const r = await fetch(window.CATALOG ? '/api/v1/orders' : '/api/create-order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: lines.map((l) => ({ id: l.id, qty: l.qty, variant: l.variant })), customer, total: lines.reduce((s, l) => s + l.price * l.qty, 0) })
      });
      let data = {};
      try { data = await r.json(); } catch (e) {}
      if (data.code === 'price_changed' || data.code === 'unavailable') {
        await refreshCatalog();
        if (back) openCheckout(data.error); // unless the buyer closed it meanwhile
        return;
      }
      if (!r.ok) throw new Error(data.error === 'not_configured' ? 'Online payment is being set up. Please try again shortly or contact us on WhatsApp.' : (data.error || 'Could not start payment. Please try again.'));

      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: data.currency || 'INR',
        order_id: data.order_id,
        name: 'Satvik Urja',
        description: (data.items || []).join(', ').slice(0, 250) || 'Sacred order',
        image: new URL('assets/satvik-urja-logo.jpg', location.href).href,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone },
        notes: { receipt: data.receipt },
        theme: { color: '#1C1C1C' },
        handler: (resp) => verify(resp, data),
        modal: { ondismiss: () => { btn.disabled = false; btn.textContent = label; err.textContent = 'Payment was not completed. You can try again.'; } }
      });
      rzp.on('payment.failed', (resp) => {
        btn.disabled = false; btn.textContent = label;
        err.textContent = 'Payment failed: ' + ((resp && resp.error && resp.error.description) || 'please try again or use another method.');
      });
      rzp.open();
    } catch (e) {
      btn.disabled = false; btn.textContent = label;
      err.textContent = e.message;
    }

    function fail(msg, id) { err.textContent = msg; box.querySelector('#' + id)?.focus(); }
  }

  async function verify(resp, order) {
    const box = shell(`<div class="suco-done"><div class="om">ॐ</div><h2 id="sucoTitle">Confirming your payment…</h2><p>Please don't close this page.</p></div>`);
    let ok = false;
    let token = '';
    try {
      const r = await fetch(window.CATALOG ? '/api/v1/orders/verify' : '/api/verify-payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(resp) });
      const data = r.ok ? await r.json() : {};
      ok = data.ok === true;
      token = data.track_token || '';
    } catch (e) {}
    if (ok) {
      writeJSON(CART_KEY, []);
      box.innerHTML = `<button type="button" class="suco-x" aria-label="Close">×</button><div class="suco-done"><div class="om">ॐ</div>
        <h2 id="sucoTitle">Shubh! Payment received</h2>
        <p>Thank you. Your order is confirmed and we will contact you on WhatsApp with dispatch details.</p>
        <p>Payment ID: <code>${esc(resp.razorpay_payment_id)}</code></p>
        <p>Order: <code>${esc(order.receipt)}</code></p>
        ${token ? `<p><a href="track.html#${esc(encodeURIComponent(token))}" style="color:#1C1C1C;font-weight:800;text-decoration:underline">Track your order</a></p>` : ''}
        <button type="button" class="suco-pay" style="max-width:280px;margin-top:14px" id="sucoDone">Continue exploring</button></div>`;
      box.querySelector('#sucoDone').addEventListener('click', () => { close(); location.reload(); });
      box.querySelector('.suco-x').addEventListener('click', () => location.reload());
    } else {
      box.innerHTML = `<button type="button" class="suco-x" aria-label="Close">×</button><div class="suco-done"><div class="om">ॐ</div>
        <h2 id="sucoTitle">We couldn't confirm the payment</h2>
        <p>If money was deducted, please don't worry. Send us this Payment ID on WhatsApp and we will confirm your order.</p>
        <p>Payment ID: <code>${esc(resp.razorpay_payment_id)}</code></p></div>`;
    }
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    if (t) { t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); }
    else alert(msg);
  }

  // Take over every checkout button on every page (runs before the page's own handler).
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#checkoutBtn, [data-checkout]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    openCheckout();
  }, true);

  window.SatvikCheckout = { open: openCheckout };
})();
