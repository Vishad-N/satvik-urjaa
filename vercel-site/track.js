/* Order tracking. The token is the part of the address after #, and only ever
   leaves the browser in the body of a POST. */
(function () {
  const box = document.getElementById('trackBox');
  const STEPS = [['paid', 'Payment received'], ['energizing', 'Energizing in Kashi'], ['dispatched', 'Dispatched'], ['delivered', 'Delivered']];
  const WHEN = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
  // Everything shown goes in as textContent.
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let latest = 0;

  function retryButton(label) {
    const b = el('button', 'btn-saffron', label);
    b.type = 'button';
    b.onclick = load;
    return b;
  }

  function message(title, text, button) {
    box.replaceChildren(el('h2', '', title), el('p', '', text), ...(button ? [retryButton(button)] : []));
  }

  function steps(order) {
    const at = Object.fromEntries(order.history.map((s) => [s.status, s.at]));
    const current = STEPS.findIndex(([key]) => key === order.status);
    const list = el('ol', 'track-steps');
    STEPS.forEach(([key, label], i) => {
      // a refunded order keeps the steps it reached
      const done = current >= 0 ? i <= current : Boolean(at[key]);
      const item = el('li', done ? 'done' : '');
      if (i === current) item.setAttribute('aria-current', 'step');
      item.append(el('strong', '', label));
      if (done && at[key]) item.append(el('span', '', WHEN.format(new Date(at[key]))));
      list.append(item);
    });
    return list;
  }

  function items(order, token) {
    // With the live catalogue, a product no longer on sale gets no review link.
    const onSale = window.CATALOG && window.CATALOG.products.map((p) => p.id);
    const list = el('ul', 'track-items');
    order.items.forEach((i) => {
      const row = el('li');
      const name = el('div');
      name.append(el('strong', '', i.name), el('span', '', [i.variant, `Qty ${i.qty}`].filter(Boolean).join(' • ')));
      if (order.status === 'delivered' && !i.reviewed && (!onSale || onSale.includes(i.product_id))) {
        const link = el('a', '', 'Write a review');
        link.href = `product.html?id=${encodeURIComponent(i.product_id)}#review=${encodeURIComponent(token)}`;
        name.append(link);
      }
      row.append(name, el('b', '', inr(i.price * i.qty)));
      list.append(row);
    });
    return list;
  }

  function show(order, token) {
    const parts = [el('h2', '', `Order ${order.receipt}`), el('p', 'track-muted', `Placed ${WHEN.format(new Date(order.created_at))}`)];
    if (order.status === 'created') {
      parts.push(el('p', 'track-note', 'Your payment is being confirmed. This page shows the change once it is received.'));
    } else if (order.status === 'refunded') {
      parts.push(el('p', 'track-note', `This order has been refunded: ${inr(order.refunded)}.`));
    } else if (order.refunded > 0) {
      parts.push(el('p', 'track-note', `${inr(order.refunded)} of this order has been refunded.`));
    }
    parts.push(steps(order));
    if (order.courier || order.tracking_number) {
      const shipping = el('p', 'track-note');
      if (order.courier) shipping.append(el('span', '', `Courier: ${order.courier}`), el('br'));
      if (order.tracking_number) shipping.append(el('span', '', `Tracking number: ${order.tracking_number}`));
      parts.push(shipping);
    }
    const total = el('p', 'track-total');
    total.append(el('span', '', 'Order total'), el('b', '', inr(order.amount)));
    parts.push(items(order, token), total);
    if (order.status === 'created') parts.push(retryButton('Check again'));
    box.replaceChildren(...parts);
  }

  const badLink = () => message('This link does not work', 'Please open the tracking link from your email or WhatsApp message again, making sure all of it is there.');

  async function load() {
    const turn = ++latest;
    const token = location.hash.slice(1);
    if (!token) return badLink();
    message('Looking for your order…', 'Please wait.');
    let status = 0;
    let data = null;
    try {
      const r = await fetch('/api/v1/orders/track', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token })
      });
      status = r.status;
      data = await r.json();
    } catch (e) {}
    if (turn !== latest) return; // the address changed meanwhile
    if (status === 200 && data) return show(data, token);
    // a 404 without the API's own message means the API is not there at all
    if (status === 404 && data && data.error) return badLink();
    message("We couldn't reach the server", status === 429 && data ? data.error : 'Please check your internet connection and try again.', 'Retry');
  }

  window.addEventListener('hashchange', load);
  load();
})();
