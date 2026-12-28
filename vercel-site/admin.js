/* ==========================================================
   SATVIK URJA — Admin Panel: API, login, dashboard, orders,
   leads and users. Talks to /api/v1/admin only; nothing is kept
   in this browser.
   ========================================================== */

/* ---------- safe HTML ---------- */
// Names, addresses and lead text are typed by strangers. Every ${value} in an
// h`` template is escaped; only the result of another h`` goes in as markup.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
class Markup { constructor(text) { this.text = text; } }
const part = (v) => (v instanceof Markup ? v.text : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v));
const h = (strings, ...values) => new Markup(strings.reduce((out, s, i) => out + s + (i < values.length ? part(values[i]) : ''), ''));
const put = (el, markup) => { el.innerHTML = part(markup); };
// Links made from data: only http(s), relative, tel: and mailto:
function safeUrl(value) {
  const text = String(value ?? '').trim();
  try {
    return ['http:', 'https:', 'tel:', 'mailto:'].includes(new URL(text, location.href).protocol) ? text : '';
  } catch (e) { return ''; }
}

const $ = (id) => document.getElementById(id);
const formatINR = (n) => '₹' + Number(n).toLocaleString('en-IN');
const INDIA = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (value) => (value ? INDIA.format(new Date(value)) : '—');
const formValues = (form) => Object.fromEntries(new FormData(form));

let toastTimer;
function say(message, isError = false) {
  const t = $('adminToast');
  t.textContent = message;
  t.classList.add('show');
  t.classList.toggle('error', isError);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), isError ? 9000 : 3000);
}

/* ---------- API ---------- */
const UNREACHABLE = "The store server can't be reached";
let session = null; // the logged-in user, once the panel is shown

class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

// `body` is sent as JSON, except a picture, which is sent as it is.
async function api(method, path, body) {
  const options = { method, credentials: 'same-origin', headers: { 'x-su-admin': '1' } };
  if (body !== undefined) {
    const raw = typeof body.arrayBuffer === 'function';
    options.headers['content-type'] = raw ? body.type : 'application/json';
    options.body = raw ? body : JSON.stringify(body);
  }
  let res;
  let data = null;
  try {
    res = await fetch('/api/v1/admin' + path, options);
    const type = res.headers.get('content-type') || '';
    if (res.ok && type.startsWith('text/csv')) return await res.blob();
    if (type.includes('json')) data = await res.json();
  } catch (e) { throw new ApiError(UNREACHABLE, 0); }
  if (res.ok && data) return data;
  // Reloading clears everything on screen and lands on the right screen.
  if (session && (res.status === 401 || data?.code === 'change_password')) location.reload();
  if (res.status === 404 || !data) throw new ApiError(UNREACHABLE, res.status);
  throw new ApiError(data.error || 'Something went wrong.', res.status, data.code);
}

/* ---------- pictures ---------- */
// At most 1600 px; WebP, or JPEG (PNG if see-through) where WebP cannot be made.
window.adminShrink = async function (file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('This picture could not be read.'); });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * k));
    canvas.height = Math.max(1, Math.round(img.height * k));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const as = (type) => new Promise((ok) => canvas.toBlob(ok, type, 0.82));
    const webp = await as('image/webp');
    if (webp && webp.type === 'image/webp') return webp;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let seeThrough = false;
    for (let i = 3; i < pixels.length && !seeThrough; i += 4) seeThrough = pixels[i] < 255;
    return await as(seeThrough ? 'image/png' : 'image/jpeg');
  } finally {
    URL.revokeObjectURL(url);
  }
};

window.adminUpload = async function (blob) {
  try {
    return (await api('POST', '/uploads', blob)).url;
  } catch (e) {
    say(e.message, true);
    throw e;
  }
};

/* ---------- events: data attributes and one listener of each kind ---------- */
const actions = {}; // [data-act] clicks
const forms = {};   // form[data-form] submits
const changes = {}; // [data-change] changes
const loaders = {}; // run when a tab opens

// Shows progress on the button and stops a second press.
async function busy(button, work) {
  if (button) {
    if (button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');
    button.disabled = true;
  }
  try {
    await work();
  } catch (e) {
    say(e.message, true);
    if (!(e instanceof ApiError)) console.error(e);
  } finally {
    if (button) {
      button.removeAttribute('aria-busy');
      button.disabled = false;
    }
  }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) busy(el.tagName === 'BUTTON' ? el : null, () => actions[el.dataset.act](el));
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const button = e.submitter || form.querySelector('button:not([type="button"])');
  if (forms[form.dataset.form]) busy(button, () => forms[form.dataset.form](form));
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el) busy(null, () => changes[el.dataset.change](el));
});

// A file chosen next to a text box: shrink, upload, put the address in the box.
changes.upload = async (input) => {
  const file = input.files[0];
  if (!file) return;
  const form = input.closest('form');
  const buttons = form.querySelectorAll('button:not([type="button"])');
  buttons.forEach((b) => { b.disabled = true; });
  try {
    say('Uploading the picture…');
    const url = await window.adminUpload(await window.adminShrink(file));
    const target = $(input.dataset.target);
    if (target.tagName === 'TEXTAREA') target.value = [target.value.trim(), url].filter(Boolean).join('\n');
    else target.value = url;
    say('✓ Picture uploaded. Press Save to keep it.');
  } finally {
    input.value = '';
    buttons.forEach((b) => { b.disabled = false; });
  }
};

/* ---------- login ---------- */
function showScreen(id) {
  ['boot', 'loginView', 'changeView', 'app'].forEach((x) => { $(x).hidden = x !== id; });
}

function showForcedChange(user) {
  showScreen('changeView');
  $('changeView').querySelector('[name=username]').value = user.email;
}

forms.login = async (form) => {
  const { email, password } = formValues(form);
  const { user } = await api('POST', '/login', { email, password });
  form.reset();
  $('adminToast').classList.remove('show');
  if (user.mustChangePassword) showForcedChange(user);
  else await startApp(user);
};

forms.password = async (form) => {
  const { current, next, repeat } = formValues(form);
  if (next !== repeat) throw new Error('The two new passwords are not the same.');
  if (next.length < 12) throw new Error('A password must be at least 12 characters.');
  try {
    await api('POST', '/password', { current, next });
  } catch (e) {
    if (e.status === 401 && !session) showScreen('loginView');
    throw e;
  }
  form.querySelectorAll('[type=password]').forEach((i) => { i.value = ''; });
  say('✓ Password changed.');
  if (!session) await startApp((await api('GET', '/me')).user);
};

actions.logout = async () => {
  await api('POST', '/logout');
  session = null;
  location.reload();
};

async function startApp(user) {
  session = user;
  const owner = user.role === 'owner';
  if (!owner) document.querySelectorAll('[data-owner]').forEach((el) => el.remove());
  $('whoAmI').textContent = `${user.name} · ${user.email} · ${user.role}`;
  $('tab-account').querySelector('[name=username]').value = user.email;
  showScreen('app');
  if (owner) await busy(null, loadDraft);
  openTab('dashboard');
}

/* ---------- tabs ---------- */
function openTab(id) {
  const button = document.querySelector(`.admin-tab-btn[data-tab="${id}"]`);
  if (!button) return;
  document.querySelectorAll('.admin-tab-btn').forEach((b) => b.classList.toggle('active', b === button));
  document.querySelectorAll('.admin-section').forEach((s) => s.classList.toggle('active', s.id === `tab-${id}`));
  $('adminPageTitle').textContent = button.dataset.title;
  if (loaders[id]) busy(null, loaders[id]);
}
actions.tab = (el) => openTab(el.dataset.tab);

/* ---------- dashboard ---------- */
const STATUS = {
  paid: 'Pending Sankalp', energizing: 'Energizing in Kashi', dispatched: 'Dispatched', delivered: 'Delivered',
  refunded: 'Refunded', cancelled: 'Cancelled', created: 'Not paid',
};
const FULFILMENT = ['paid', 'energizing', 'dispatched', 'delivered'];

loaders.dashboard = async () => {
  const s = await api('GET', '/summary');
  const cards = [
    ['Paid orders (30 days)', s.paid_orders_30d], ['Revenue (30 days)', formatINR(s.revenue_30d)],
    ['New leads', s.new_leads], ['Pending reviews', s.pending_reviews], ['Products on the site', s.products],
    ['Reels on the site', s.reels], ['Videos on the site', s.videos],
    ['Emails waiting', s.unsent_emails], ['Emails failed', s.failed_emails],
  ];
  put($('kpiGrid'), cards.map(([label, value]) => h`<div class="kpi-card"><span>${label}</span><strong>${value}</strong></div>`));
  put($('statusCounts'), Object.entries(STATUS).map(([key, label]) => h`<span class="pill">${label}: ${s.orders[key] || 0}</span>`));
};

/* ---------- orders ---------- */
const orders = { list: [], next: null, seq: 0, open: null };

async function loadOrders(more) {
  const seq = ++orders.seq;
  const query = new URLSearchParams();
  const { status, q } = formValues(document.querySelector('[data-form="order-filter"]'));
  if (status) query.set('status', status);
  if (q.trim()) query.set('q', q.trim());
  if (more && orders.next) query.set('before', orders.next);
  const data = await api('GET', `/orders?${query}`);
  if (seq !== orders.seq) return; // a newer search is on its way
  orders.list = more ? [...orders.list, ...data.orders] : data.orders;
  orders.next = data.next;
  renderOrders();
}

function renderOrders() {
  put($('ordersTable'), h`
    <thead><tr><th>Receipt</th><th>Date (India)</th><th>Devotee</th><th>Items</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>${orders.list.length ? orders.list.map((o) => h`
      <tr>
        <td><button type="button" class="btn-sm-outline" data-act="order-open" data-id="${o.id}">${o.receipt}</button></td>
        <td>${formatDate(o.paid_at || o.created_at)}</td>
        <td><strong>${o.customer_name}</strong><br /><span class="muted">${o.phone} · ${o.city}</span></td>
        <td>${o.items}</td>
        <td><strong>${formatINR(o.amount)}</strong></td>
        <td>${STATUS[o.status] || o.status}</td>
      </tr>`) : h`<tr><td colspan="6" class="muted">No orders found.</td></tr>`}
    </tbody>`);
  $('ordersMore').hidden = !orders.next;
}

loaders.orders = () => {
  const select = $('ofStatus');
  if (!select.options.length) {
    put(select, h`<option value="">All paid orders</option>${Object.entries(STATUS).map(([k, v]) => h`<option value="${k}">${v}</option>`)}`);
  }
  showOrderList();
  return loadOrders(false);
};
forms['order-filter'] = () => loadOrders(false);
changes['order-filter'] = () => loadOrders(false);
actions['orders-more'] = () => loadOrders(true);

function showOrderList() {
  orders.open = null;
  put($('orderDetail'), '');
  $('orderDetail').hidden = true;
  $('orderList').hidden = false;
  $('csvCard').hidden = false;
}
actions['order-back'] = () => { showOrderList(); return loadOrders(false); };

const toRefund = (order) => {
  const captured = order.payments.filter((p) => p.status === 'captured');
  if (captured.length !== 1) return 0;
  return Math.round((captured[0].amount - captured[0].refunded) * 100) / 100;
};

function renderOrder(o) {
  orders.open = o;
  const amount = toRefund(o);
  const requested = o.payments.find((p) => p.refund_requested_at);
  const phone = safeUrl(`tel:${o.phone}`);
  const mail = safeUrl(`mailto:${o.email}`);
  put($('orderDetail'), h`
    <div class="panel-head">
      <h3>Order ${o.receipt} · ${STATUS[o.status] || o.status} · ${formatINR(o.amount)}</h3>
      <div class="row">
        ${o.status !== 'cancelled' ? h`<button type="button" class="btn-sm-outline" data-act="copy-track">Copy tracking link</button>` : ''}
        <button type="button" class="btn-sm-outline" data-act="order-open" data-id="${o.id}">↻ Reload</button>
        <button type="button" class="btn-sm-outline" data-act="order-back">← All orders</button>
      </div>
    </div>
    <p class="muted">Placed ${formatDate(o.created_at)} · Paid ${formatDate(o.paid_at)}</p>
    <div class="table-wrap"><table class="admin-table">
      <thead><tr><th>Item</th><th>Option</th><th>Qty</th><th>Price</th></tr></thead>
      <tbody>${o.items.map((i) => h`<tr><td>${i.name}</td><td>${i.variant || '—'}</td><td>${i.qty}</td><td>${formatINR(i.price)}</td></tr>`)}</tbody>
    </table></div>
    <div class="form-grid-2" style="margin-top:14px; gap:14px; overflow-wrap:anywhere;">
      <div><strong>Address</strong><br />${o.customer_name}<br />${o.address}<br />${o.city}, ${o.state} ${o.pincode}<br />
        ${phone ? h`<a href="${phone}">${o.phone}</a>` : o.phone}<br />${mail && o.email ? h`<a href="${mail}">${o.email}</a>` : o.email}</div>
      <div><strong>Sankalp name &amp; Gotra</strong><br />${o.gotra || '—'}<br /><br />
        <strong>Courier</strong><br />${o.courier || '—'} ${o.tracking_number}</div>
    </div>
    <h4 style="margin:16px 0 6px;">Payments</h4>
    <div class="table-wrap"><table class="admin-table">
      <thead><tr><th>Payment</th><th>Method</th><th>Status</th><th>Amount</th><th>Refunded</th><th>Date</th></tr></thead>
      <tbody>${o.payments.length ? o.payments.map((p) => h`<tr><td>${p.id}</td><td>${p.method}</td><td>${p.status}${p.refund_requested_at ? h` · <strong>refund requested ${formatDate(p.refund_requested_at)}</strong>` : ''}</td><td>${formatINR(p.amount)}</td><td>${formatINR(p.refunded)}</td><td>${formatDate(p.created_at)}</td></tr>`) : h`<tr><td colspan="6" class="muted">No payment.</td></tr>`}</tbody>
    </table></div>
    <h4 style="margin:16px 0 6px;">History</h4>
    <ul style="padding-left:18px; font-size:0.84rem;">${o.events.map((e) => h`<li>${formatDate(e.created_at)} — ${STATUS[e.old_status] || e.old_status || 'New'} → ${STATUS[e.new_status] || e.new_status} (${e.actor})</li>`)}</ul>
    ${FULFILMENT.includes(o.status) ? h`
      <h4 style="margin:16px 0 8px;">Change status</h4>
      <form data-form="order-status" class="row row-end" autocomplete="off">
        <div class="field-group"><label for="osStatus">Status</label><select id="osStatus" name="status">${FULFILMENT.map((k) => h`<option value="${k}" ${k === o.status && 'selected'}>${STATUS[k]}</option>`)}</select></div>
        <div class="field-group"><label for="osTracking">Tracking number (optional)</label><input id="osTracking" name="tracking_number" maxlength="100" value="${o.tracking_number}" /></div>
        <div class="field-group"><label for="osCourier">Courier (optional)</label><input id="osCourier" name="courier" maxlength="100" value="${o.courier}" /></div>
        <div class="field-group"><button class="btn-saffron">Update order</button></div>
      </form>` : ''}
    ${session.role === 'owner' && amount > 0 && !requested ? h`
      <h4 style="margin:16px 0 8px; color:#C62828;">Refund</h4>
      <form data-form="refund" autocomplete="off">
        <p class="ed-help">This sends <strong>${formatINR(amount)}</strong> back to the buyer of order <strong>${o.receipt}</strong> through Razorpay. It cannot be undone. To confirm, type the last 4 characters of the receipt.</p>
        <div class="row row-end">
          <div class="field-group"><label for="rfCode">Last 4 characters of ${o.receipt}</label><input id="rfCode" name="code" maxlength="4" required /></div>
          <div class="field-group"><button class="btn-sm-danger">Refund ${formatINR(amount)}</button></div>
        </div>
      </form>` : ''}
    ${requested ? h`<p class="pill pill-warn" style="margin-top:12px;">Refund requested ${formatDate(requested.refund_requested_at)}</p>` : ''}
  `);
  $('orderDetail').hidden = false;
  $('orderList').hidden = true;
  $('csvCard').hidden = true;
}

async function openOrder(id) {
  const { order } = await api('GET', `/orders/${Number(id)}`);
  renderOrder(order);
}
actions['order-open'] = (el) => openOrder(el.dataset.id);

// For sending to the buyer on WhatsApp.
actions['copy-track'] = async () => {
  const link = `${location.origin}/track.html#${orders.open.track_token}`;
  try {
    await navigator.clipboard.writeText(link);
    say('✓ Tracking link copied.');
  } catch (e) {
    prompt('Copy this tracking link:', link);
  }
};

forms['order-status'] = async (form) => {
  const { id, status: from } = orders.open;
  try {
    const { order } = await api('PATCH', `/orders/${id}`, { from, ...formValues(form) });
    renderOrder(order);
    say(`✓ Order ${order.receipt} updated to "${STATUS[order.status]}"`);
  } catch (e) {
    if (e.code === 'conflict') await openOrder(id);
    throw e;
  }
};

forms.refund = async (form) => {
  const o = orders.open;
  if (formValues(form).code.trim().toLowerCase() !== o.receipt.slice(-4).toLowerCase()) {
    throw new Error('Those are not the last 4 characters of the receipt.');
  }
  let result;
  try {
    result = await api('POST', `/orders/${o.id}/refund`, { amount: toRefund(o) });
  } catch (e) {
    // The refund may or may not have happened; show what the server knows now.
    await openOrder(o.id).catch(() => {});
    throw e;
  }
  await openOrder(o.id);
  if (result.pending) say(result.error, true);
  else say(`✓ Refund of order ${o.receipt} sent to Razorpay.`);
};

forms.csv = async (form) => {
  const query = new URLSearchParams(Object.entries(formValues(form)).filter(([, v]) => v));
  saveFile(await api('GET', `/orders.csv?${query}`), 'orders.csv');
  say('✓ CSV downloaded.');
};

function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- leads ---------- */
const leads = { list: [], next: null, seq: 0 };

async function loadLeads(more) {
  const seq = ++leads.seq;
  const query = new URLSearchParams();
  if ($('lfStatus').value) query.set('status', $('lfStatus').value);
  if ($('lfType').value) query.set('type', $('lfType').value);
  if (more && leads.next) query.set('before', leads.next);
  const data = await api('GET', `/leads?${query}`);
  if (seq !== leads.seq) return;
  leads.list = more ? [...leads.list, ...data.leads] : data.leads;
  leads.next = data.next;
  renderLeads();
}

function renderLeads() {
  put($('leadsList'), leads.list.length ? leads.list.map((l) => {
    const phone = l.phone && safeUrl(`tel:${l.phone}`);
    const mail = l.email && safeUrl(`mailto:${l.email}`);
    return h`
      <div class="lead">
        <p><strong>${l.name || l.email || 'No name'}</strong> <span class="pill">${l.type === 'photos' ? 'photo request' : l.type}</span>
          <span class="pill ${l.status === 'new' ? 'pill-warn' : 'pill-ok'}">${l.status}</span>
          <span class="muted">${formatDate(l.created_at)}</span></p>
        <p>${phone ? h`<a href="${phone}">${l.phone}</a> ` : l.phone} ${mail ? h`<a href="${mail}">${l.email}</a>` : l.email}</p>
        ${l.birth ? h`<p>Birth details: ${l.birth}</p>` : ''}
        ${l.focus ? h`<p>Focus: ${l.focus}</p>` : ''}
        ${l.product ? h`<p>Wants photos/video of: <strong>${l.product}</strong></p>` : ''}
        <div class="field-group"><label for="note${l.id}">Notes</label><textarea id="note${l.id}" rows="2" maxlength="5000">${l.notes}</textarea></div>
        <div class="row">
          <button type="button" class="btn-sm-outline" data-act="lead-notes" data-id="${l.id}">Save notes</button>
          <button type="button" class="btn-sm-outline" data-act="lead-status" data-id="${l.id}" data-status="${l.status === 'new' ? 'contacted' : 'new'}">${l.status === 'new' ? 'Mark contacted' : 'Mark as new'}</button>
          ${session.role === 'owner' ? h`<button type="button" class="btn-sm-danger" data-act="lead-delete" data-id="${l.id}">Delete</button>` : ''}
        </div>
      </div>`;
  }) : h`<p class="muted">No leads found.</p>`);
  $('leadsMore').hidden = !leads.next;
}

loaders.leads = () => loadLeads(false);
changes['lead-filter'] = () => loadLeads(false);
actions['leads-more'] = () => loadLeads(true);

async function changeLead(id, change) {
  const { lead } = await api('PATCH', `/leads/${Number(id)}`, change);
  // Keep other notes being typed on screen.
  const drafts = leads.list.map((l) => [l.id, $(`note${l.id}`)?.value]);
  leads.list = leads.list.map((l) => (l.id === lead.id ? lead : l));
  renderLeads();
  drafts.forEach(([other, value]) => { if (other !== lead.id && value != null) $(`note${other}`).value = value; });
  say('✓ Lead saved.');
}
actions['lead-notes'] = (el) => changeLead(el.dataset.id, { notes: $(`note${el.dataset.id}`).value });
actions['lead-status'] = (el) => changeLead(el.dataset.id, { status: el.dataset.status });
actions['lead-delete'] = async (el) => {
  const lead = leads.list.find((l) => l.id === Number(el.dataset.id));
  if (!confirm(`Permanently delete the lead from ${lead.name || lead.email || lead.phone}? This cannot be undone.`)) return;
  await api('DELETE', `/leads/${lead.id}`);
  leads.list = leads.list.filter((l) => l.id !== lead.id);
  renderLeads();
  say('Lead deleted.');
};

/* ---------- reviews ---------- */
const reviews = { list: [], next: null, seq: 0 };
const REVIEW_STATUS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

async function loadReviews(more) {
  const seq = ++reviews.seq;
  const query = new URLSearchParams();
  if ($('rvStatus').value) query.set('status', $('rvStatus').value);
  if (more && reviews.next) query.set('before', reviews.next);
  const data = await api('GET', `/reviews?${query}`);
  if (seq !== reviews.seq) return;
  reviews.list = more ? [...reviews.list, ...data.reviews] : data.reviews;
  reviews.next = data.next;
  renderReviews();
}

function renderReviews() {
  const move = (r, status, label) => r.status !== status && h`<button type="button" class="btn-sm-outline" data-act="review-status" data-id="${r.id}" data-status="${status}">${label}</button>`;
  put($('reviewsList'), reviews.list.length ? reviews.list.map((r) => h`
    <div class="lead">
      <p><a href="${`product.html?id=${encodeURIComponent(r.product_id)}`}" target="_blank" rel="noopener"><strong>${r.product_name || r.product_id}</strong></a>
        <span class="pill ${r.status === 'pending' ? 'pill-warn' : r.status === 'approved' ? 'pill-ok' : ''}">${REVIEW_STATUS[r.status]}</span>
        ${r.verified ? h`<span class="pill pill-ok">Verified buyer</span>` : ''}
        <span class="muted">${formatDate(r.created_at)}</span></p>
      <p>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)} <strong>${r.title}</strong></p>
      <p style="white-space:pre-line;">${r.body}</p>
      <p class="muted">${[r.author, r.city].filter(Boolean).join(' · ')}</p>
      <div class="row">
        ${move(r, 'approved', 'Approve')}
        ${move(r, 'rejected', 'Reject')}
        ${move(r, 'pending', 'Back to pending')}
        ${session.role === 'owner' ? h`<button type="button" class="btn-sm-danger" data-act="review-delete" data-id="${r.id}">Delete</button>` : ''}
      </div>
    </div>`) : h`<p class="muted">No reviews found.</p>`);
  $('reviewsMore').hidden = !reviews.next;
}

loaders.reviews = () => loadReviews(false);
changes['review-filter'] = () => loadReviews(false);
actions['reviews-more'] = () => loadReviews(true);

// Takes a review that no longer belongs off the screen.
function showReviews() {
  if (!reviews.list.length && reviews.next) return loadReviews(false);
  renderReviews();
}
actions['review-status'] = async (el) => {
  const { review } = await api('PATCH', `/reviews/${Number(el.dataset.id)}`, { status: el.dataset.status });
  const filter = $('rvStatus').value;
  reviews.list = reviews.list.map((r) => (r.id === review.id ? review : r)).filter((r) => !filter || r.status === filter);
  say('✓ Review saved.');
  return showReviews();
};
actions['review-delete'] = async (el) => {
  const review = reviews.list.find((r) => r.id === Number(el.dataset.id));
  if (!confirm(`Permanently delete the review by ${review.author}? This cannot be undone.`)) return;
  await api('DELETE', `/reviews/${review.id}`);
  reviews.list = reviews.list.filter((r) => r !== review);
  say('Review deleted.');
  return showReviews();
};

/* ---------- users (owner) ---------- */
let users = [];

loaders.users = async () => {
  ({ users } = await api('GET', '/users'));
  put($('userTable'), h`
    <thead><tr><th>Name</th><th>Role</th><th>State</th><th>Actions</th></tr></thead>
    <tbody>${users.map((u) => h`
      <tr>
        <td><strong>${u.name}</strong><br /><span class="muted">${u.email}</span></td>
        <td><select class="inline-input" aria-label="Role of ${u.name}" data-change="user-role" data-id="${u.id}">
          <option value="staff" ${u.role === 'staff' && 'selected'}>Staff</option><option value="owner" ${u.role === 'owner' && 'selected'}>Owner</option></select></td>
        <td>${u.active ? 'Active' : 'Deactivated'}${u.mustChangePassword ? ' · temporary password' : ''}${u.locked_until && new Date(u.locked_until) > new Date() ? ` · locked until ${formatDate(u.locked_until)}` : ''}</td>
        <td><div class="row">
          <button type="button" class="${u.active ? 'btn-sm-danger' : 'btn-sm-outline'}" data-act="user-active" data-id="${u.id}">${u.active ? 'Deactivate' : 'Activate'}</button>
          <button type="button" class="btn-sm-outline" data-act="user-reset" data-id="${u.id}">Reset password</button>
        </div></td>
      </tr>`)}
    </tbody>`);
};

const findUser = (id) => users.find((u) => u.id === Number(id));

// The password is shown once and lives only on screen until hidden.
function showTempPassword(email, password) {
  const box = $('tempPassword');
  put(box, h`<p>Temporary password for <strong>${email}</strong> (shown only once):</p>
    <p><code id="tempValue" style="font-size:1rem;">${password}</code></p>
    <div class="row"><button type="button" class="btn-sm-outline" data-act="copy-temp">Copy</button><button type="button" class="btn-sm-outline" data-act="hide-temp">Done, hide it</button></div>`);
  box.hidden = false;
  box.scrollIntoView({ block: 'nearest' });
}
actions['copy-temp'] = async () => {
  await navigator.clipboard.writeText($('tempValue').textContent).catch(() => { throw new Error('Could not copy. Please select the password and copy it.'); });
  say('✓ Copied.');
};
actions['hide-temp'] = () => { put($('tempPassword'), ''); $('tempPassword').hidden = true; };

forms['user-add'] = async (form) => {
  const { user, temporaryPassword } = await api('POST', '/users', formValues(form));
  form.reset();
  showTempPassword(user.email, temporaryPassword);
  await loaders.users();
};

async function changeUser(id, change) {
  try {
    await api('PATCH', `/users/${Number(id)}`, change);
    say('✓ User saved.');
    // Taking away your own rights: start again with what is left.
    if (Number(id) === session.id) return location.reload();
  } finally {
    await loaders.users();
  }
}
changes['user-role'] = (el) => changeUser(el.dataset.id, { role: el.value });
actions['user-active'] = (el) => {
  const u = findUser(el.dataset.id);
  if (u.active && !confirm(`Deactivate ${u.name}? They are logged out and cannot log in.`)) return;
  return changeUser(u.id, { active: !u.active });
};
actions['user-reset'] = async (el) => {
  const u = findUser(el.dataset.id);
  if (!confirm(`Give ${u.name} a new temporary password? They are logged out everywhere.`)) return;
  const { temporaryPassword } = await api('POST', `/users/${u.id}/reset-password`);
  if (u.id === session.id) {
    alert(`Your new temporary password (note it now): ${temporaryPassword}`);
    return location.reload();
  }
  showTempPassword(u.email, temporaryPassword);
  await loaders.users();
};

/* ---------- payment and email keys (owner) ---------- */
const KEY_STATES = { panel: 'Saved here', server: 'From the server settings', unreadable: 'Cannot be read: enter it again', none: 'Not set' };
const RAZORPAY_PAIR = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'];

// Secrets never come back from the server: only a hint, shown as the placeholder.
function showKeys(data) {
  const tab = $('tab-keys');
  for (const { name, state, hint } of data.settings) {
    tab.querySelector(`[name="${name}"]`).placeholder = hint;
    tab.querySelector(`[data-state="${name}"]`).textContent = KEY_STATES[state];
    tab.querySelector(`[data-act="keys-remove"][data-name="${name}"]`).hidden = state !== 'panel' && state !== 'unreadable';
  }
  tab.querySelectorAll('[name=username]').forEach((el) => { el.value = session.email; });
  tab.querySelectorAll('[data-form] input, [data-form] button').forEach((el) => { el.disabled = !data.available; });
  $('keysUnavailable').hidden = data.available;

  const mode = $('razorpayMode');
  mode.hidden = !data.razorpayMode;
  mode.textContent = data.razorpayMode === 'live' ? 'Live mode' : 'Test mode';
  mode.className = `pill ${data.razorpayMode === 'live' ? 'pill-ok' : 'pill-warn'}`;
  $('webhookUrl').textContent = `${location.origin}/api/v1/webhooks/razorpay`;

  const why = [
    !data.siteUrlSet && 'the website address (SITE_URL) is not set on the server',
    data.settings.some((s) => s.name === 'NOTIFY_FROM' && s.state === 'none') && 'the sender is not set',
  ].filter(Boolean);
  $('buyerNote').hidden = data.buyerEmails;
  $('buyerNote').textContent = `Buyers get no emails yet: ${why.join(' and ') || 'the API key or the address for order emails is missing'}.`;
}

loaders.keys = async () => showKeys(await api('GET', '/settings'));

// Passwords and secrets are cleared after every save, whether it worked or not.
async function saveKeys(form, values, password) {
  try {
    showKeys(await api('PUT', '/settings', { password, values }));
  } finally {
    form.querySelectorAll('[type=password]').forEach((i) => { i.value = ''; });
  }
}

forms.keys = async (form) => {
  const { username, password, ...fields } = formValues(form);
  const values = Object.fromEntries(Object.entries(fields).map(([name, v]) => [name, v.trim()]).filter(([, v]) => v));
  if (!Object.keys(values).length) return say('Nothing was changed.');
  if (values.RAZORPAY_KEY_ID?.startsWith('rzp_live_')
    && !confirm('These are live keys: real money will be taken from buyers. Save them?')) return;
  await saveKeys(form, values, password);
  form.reset();
  form.elements.username.value = session.email;
  say('✓ Saved.');
};

actions['keys-remove'] = async (el) => {
  const form = el.closest('form');
  const { password } = form.elements;
  if (!password.value) {
    password.focus();
    return say('Enter your admin password, then press Remove again.', true);
  }
  const pair = RAZORPAY_PAIR.includes(el.dataset.name);
  if (!confirm(`Remove ${pair ? 'the Razorpay key ID and key secret' : 'this setting'} saved here? The server setting is used instead, if there is one.`)) return;
  const names = pair ? RAZORPAY_PAIR : [el.dataset.name];
  await saveKeys(form, Object.fromEntries(names.map((name) => [name, null])), password.value);
  say('✓ Removed.');
};

actions['keys-test'] = async () => {
  await api('POST', '/settings/test-email');
  say('✓ Test email sent. Check the inbox for order emails.');
};

actions['copy-webhook'] = async () => {
  await navigator.clipboard.writeText($('webhookUrl').textContent).catch(() => { throw new Error('Could not copy. Please select the address and copy it.'); });
  say('✓ Copied.');
};

/* ---------- start ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { user } = await api('GET', '/me');
    if (user.mustChangePassword) showForcedChange(user);
    else await startApp(user);
  } catch (e) {
    showScreen('loginView');
    if (e.status !== 401) say(e.message, true);
  }
});
