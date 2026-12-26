/* Admin panel: products, reels and videos (owner). One list and one form each. */

const CATEGORIES = [['rudraksha', 'Rudraksha'], ['mala', 'Malas'], ['bracelet', 'Bracelets'], ['gemstone', 'Gemstones'], ['yantra', 'Yantras & Vaastu'], ['puja', 'Puja & Hampers']];

// [key, label, type]. Keys in `top` are fields of the item; the rest are its details.
const KINDS = {
  product: {
    label: 'Product', title: 'name', image: 'image', top: ['name', 'category', 'price', 'mrp'],
    fields: [
      ['name', 'Product Name', 'required'], ['category', 'Category', 'category'],
      ['price', 'Selling Price (₹)', 'money'], ['mrp', 'MRP (₹)', 'money'],
      ['origin', 'Origin & Certification', 'text'], ['planet', 'Ruling Planet / Deity', 'text'],
      ['badge', 'Badge on the photo', 'text'], ['mantra', 'Beej Mantra', 'text'],
      ['rating', 'Rating (0 to 5, optional)', 'rating'], ['reviewsCount', 'Number of reviews (optional)', 'count'],
      ['image', 'Main photo', 'image'], ['gallery', 'Gallery photos (one address per line)', 'images'],
      ['desc', 'Product Description', 'area'], ['vidhi', 'How to wear (Vidhi)', 'area'],
      ['benefits', 'Benefits (one per line)', 'lines'], ['variants', 'Options (one per line)', 'options'],
    ],
  },
  reel: {
    label: 'Reel', title: 'title', image: 'thumb', top: ['title', 'productId'],
    fields: [
      ['title', 'Reel Title', 'required'], ['productId', 'Linked Product', 'product'],
      ['tag', 'Tag / Category', 'text'], ['duration', 'Duration (like 0:48)', 'text'],
      ['views', 'Views (only if real)', 'text'], ['thumb', 'Thumbnail', 'image'], ['summary', 'Summary', 'area'],
    ],
  },
  video: {
    label: 'Video', title: 'title', image: 'thumb', top: ['title', 'productId'],
    fields: [
      ['title', 'Video Title', 'required'], ['productId', 'Linked Product', 'product'],
      ['category', 'Category', 'text'], ['speaker', 'Speaker', 'text'],
      ['duration', 'Duration (like 06:24)', 'text'], ['thumb', 'Thumbnail', 'image'],
      ['chapters', 'Chapters (one per line)', 'lines'], ['summary', 'Summary', 'area'],
    ],
  },
};

const catalog = { product: [], reel: [], video: [] };
const editing = { product: null, reel: null, video: null };
const basePath = (kind) => (kind === 'product' ? '/products' : '/media');

async function loadProducts() {
  catalog.product = (await api('GET', '/products')).products;
}
async function loadMedia() {
  const { media } = await api('GET', '/media');
  catalog.reel = media.filter((m) => m.type === 'reel');
  catalog.video = media.filter((m) => m.type === 'video');
}

async function reload(kind) {
  if (kind === 'product') await loadProducts();
  else await Promise.all([loadProducts(), loadMedia()]);
  renderList(kind);
}
loaders.products = () => reload('product');
loaders.reels = () => reload('reel');
loaders.videos = () => reload('video');

function renderList(kind) {
  const spec = KINDS[kind];
  const list = catalog[kind];
  const isProduct = kind === 'product';
  put($(`${kind}Table`), h`
    <thead><tr><th>Image</th><th>Name</th><th>${isProduct ? 'Price' : 'Linked product'}</th><th>Actions</th></tr></thead>
    <tbody>${list.length ? list.map((item, i) => {
      const image = safeUrl(item.details[spec.image]);
      return h`
      <tr>
        <td>${image ? h`<img src="${image}" alt="" class="tbl-img" />` : ''}</td>
        <td><strong>${item[spec.title]}</strong>${item.active ? '' : h` <span class="pill pill-warn">Hidden</span>`}<br />
          <span class="muted">${isProduct ? [item.category, item.details.origin].filter(Boolean).join(' · ') : item.details.tag || item.details.category}</span></td>
        <td>${isProduct ? h`<strong>${formatINR(item.price)}</strong> <s class="muted">${formatINR(item.mrp)}</s>` : catalog.product.find((p) => p.id === item.productId)?.name || '—'}</td>
        <td><div class="row">
          <button type="button" class="btn-sm-outline" data-act="edit-item" data-kind="${kind}" data-id="${item.id}">Edit</button>
          ${isProduct && item.active ? h`<a class="btn-sm-outline" href="${`product.html?id=${encodeURIComponent(item.id)}`}" target="_blank" rel="noopener">View</a>` : ''}
          <button type="button" class="btn-sm-outline" data-act="toggle-item" data-kind="${kind}" data-id="${item.id}">${item.active ? 'Hide' : 'Show'}</button>
          <button type="button" class="btn-sm-outline" data-act="move-item" data-kind="${kind}" data-id="${item.id}" data-dir="-1" aria-label="Move up" ${i === 0 && 'disabled'}>&uarr;</button>
          <button type="button" class="btn-sm-outline" data-act="move-item" data-kind="${kind}" data-id="${item.id}" data-dir="1" aria-label="Move down" ${i === list.length - 1 && 'disabled'}>&darr;</button>
        </div></td>
      </tr>`;
    }) : h`<tr><td colspan="4" class="muted">Nothing here yet.</td></tr>`}
    </tbody>`);
}

function fieldHtml(kind, [key, label, type], item) {
  const id = `${kind}-${key}`;
  const value = KINDS[kind].top.includes(key) ? item[key] : item.details?.[key];
  const wrap = (control) => h`<div class="field-group"><label for="${id}">${label}</label>${control}</div>`;
  if (type === 'category') {
    const choices = !value || CATEGORIES.some(([v]) => v === value) ? CATEGORIES : [...CATEGORIES, [value, value]];
    return wrap(h`<select id="${id}" name="${key}">${choices.map(([v, t]) => h`<option value="${v}" ${v === value && 'selected'}>${t}</option>`)}</select>`);
  }
  if (type === 'product') {
    return wrap(h`<select id="${id}" name="${key}"><option value="">— none —</option>${catalog.product.map((p) => h`<option value="${p.id}" ${p.id === value && 'selected'}>${p.name}</option>`)}</select>`);
  }
  if (type === 'money') return wrap(h`<input type="number" id="${id}" name="${key}" min="0.01" max="1000000" step="0.01" value="${value}" required />`);
  if (type === 'rating') return wrap(h`<input type="number" id="${id}" name="${key}" min="0" max="5" step="0.1" value="${value}" />`);
  if (type === 'count') return wrap(h`<input type="number" id="${id}" name="${key}" min="0" step="1" value="${value}" />`);
  if (type === 'required') return wrap(h`<input id="${id}" name="${key}" maxlength="200" value="${value}" required />`);
  if (type === 'area') return wrap(h`<textarea id="${id}" name="${key}" rows="3" maxlength="5000">${value}</textarea>`);
  if (type === 'lines') return wrap(h`<textarea id="${id}" name="${key}" rows="4">${(value || []).join('\n')}</textarea>`);
  if (type === 'options') {
    const hidden = (item.variants || []).filter((v) => !v.active).map((v) => v.name);
    return wrap(h`<textarea id="${id}" name="${key}" rows="4">${(item.variants || []).map((v) => v.name).join('\n')}</textarea>
      ${hidden.length ? h`<span class="muted">Hidden from buyers: ${hidden.join(', ')}</span>` : ''}`);
  }
  if (type === 'image') {
    const src = safeUrl(value);
    return wrap(h`<input id="${id}" name="${key}" value="${value}" required placeholder="assets/photo.jpg, or upload below" />
      <input type="file" accept="image/*" aria-label="Upload ${label}" data-change="upload" data-target="${id}" />
      ${src ? h`<img src="${src}" alt="Current photo" class="preview-img" />` : ''}`);
  }
  if (type === 'images') {
    return wrap(h`<textarea id="${id}" name="${key}" rows="3">${(value || []).join('\n')}</textarea>
      <input type="file" accept="image/*" aria-label="Upload a gallery photo" data-change="upload" data-target="${id}" />`);
  }
  return wrap(h`<input id="${id}" name="${key}" maxlength="5000" value="${value}" />`);
}

function openEditor(kind, item) {
  editing[kind] = item;
  const card = $(`${kind}Editor`);
  put(card, h`
    <div class="panel-head">
      <h3>${item.id ? `Edit: ${item[KINDS[kind].title]}` : `Add New ${KINDS[kind].label}`}</h3>
      <button type="button" class="btn-sm-outline" data-act="close-editor" data-kind="${kind}">Close</button>
    </div>
    <form data-form="item" data-kind="${kind}" autocomplete="off">
      <div class="form-grid-2">${KINDS[kind].fields.map((f) => fieldHtml(kind, f, item))}</div>
      <p class="field-group"><label><input type="checkbox" name="active" ${item.active !== false && 'checked'} /> Visible on the site</label></p>
      <button class="btn-saffron">Save ${KINDS[kind].label}</button>
    </form>`);
  card.hidden = false;
  card.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function closeEditor(kind) {
  editing[kind] = null;
  put($(`${kind}Editor`), '');
  $(`${kind}Editor`).hidden = true;
}
actions['close-editor'] = (el) => closeEditor(el.dataset.kind);

const findItem = (el) => catalog[el.dataset.kind].find((x) => x.id === el.dataset.id);

actions['new-item'] = async (el) => {
  const { kind } = el.dataset;
  openTab(`${kind}s`);
  await reload(kind);
  openEditor(kind, { details: {}, variants: [], active: true });
};
actions['edit-item'] = (el) => openEditor(el.dataset.kind, findItem(el));

// A hidden option stays hidden, also when it is renamed in place.
function readOptions(text, old) {
  const names = text.split('\n').map((s) => s.trim()).filter(Boolean);
  return names.map((name, i) => {
    let found = old.find((v) => v.name === name);
    if (!found && names.length === old.length && !names.includes(old[i].name)) found = old[i];
    return { name, active: found ? found.active : true };
  });
}

// The body the API expects, from an item as the API returned it.
function requestBody(kind, item) {
  return kind === 'product'
    ? { name: item.name, category: item.category, price: item.price, mrp: item.mrp, active: item.active, details: item.details, variants: item.variants, updated_at: item.updated_at }
    : { type: kind, title: item.title, productId: item.productId, active: item.active, details: item.details, updated_at: item.updated_at };
}

// Saves; if someone else got there first, reloads the list.
async function saving(kind, request) {
  try {
    await request();
  } catch (e) {
    if (e.code === 'conflict') { closeEditor(kind); await reload(kind); }
    throw e;
  }
  await reload(kind);
}

forms.item = async (form) => {
  const { kind } = form.dataset;
  const spec = KINDS[kind];
  const old = editing[kind];
  const item = { ...old, details: { ...old.details }, active: form.elements.active.checked };
  for (const [key, , type] of spec.fields) {
    const text = form.elements[key].value;
    if (type === 'options') { item.variants = readOptions(text, old.variants || []); continue; }
    const value = type === 'money' ? Number(text)
      : type === 'lines' || type === 'images' ? text.split('\n').map((s) => s.trim()).filter(Boolean)
        : type === 'rating' || type === 'count' ? (text === '' ? '' : Number(text))
          : text.trim();
    if (spec.top.includes(key)) item[key] = value;
    else if (value === '' || (Array.isArray(value) && !value.length)) delete item.details[key];
    else item.details[key] = value;
  }
  await saving(kind, async () => {
    if (old.id) await api('PUT', `${basePath(kind)}/${encodeURIComponent(old.id)}`, requestBody(kind, item));
    else await api('POST', basePath(kind), requestBody(kind, item));
    closeEditor(kind);
    say(`✓ ${spec.label} saved.${item.active ? ' It is on the site within a minute or two.' : ''}`);
  });
};

actions['toggle-item'] = async (el) => {
  const { kind } = el.dataset;
  const item = findItem(el);
  await saving(kind, async () => {
    await api('PUT', `${basePath(kind)}/${encodeURIComponent(item.id)}`, requestBody(kind, { ...item, active: !item.active }));
    // An open form for this item is now out of date.
    if (editing[kind]?.id === item.id) closeEditor(kind);
    say(item.active ? 'Hidden from the site.' : '✓ Shown on the site.');
  });
};

actions['move-item'] = async (el) => {
  const { kind } = el.dataset;
  const ids = catalog[kind].map((x) => x.id);
  const from = ids.indexOf(el.dataset.id);
  const to = from + Number(el.dataset.dir);
  if (to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  await saving(kind, () => api('PUT', `${basePath(kind)}/order`, kind === 'product' ? { ids } : { type: kind, ids }));
};
