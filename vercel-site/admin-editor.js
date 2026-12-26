/* Admin panel: the shared draft of page edits (menus, sub-categories, product
   page studio, banners, website editor), preview, publish and backup (owner). */

/* ---------- the draft ---------- */
// The pages in the preview frames read window.adminDraft (see site-content.js).
window.adminDraft = null;
const DRAFT_KEYS = ['satvikurja_content', 'satvikurja_admin_settings', 'satvikurja_admin_menus', 'satvikurja_admin_subcats', 'satvikurja_admin_pdp_custom'];

const draft = { revision: 0, versions: [], live: null, chain: Promise.resolve(), generation: 0, pending: 0, unsaved: false };

// What visitors see now, to tell whether the draft differs.
async function loadLive() {
  try {
    // ?t= gets past the CDN's cached copy, so a publish shows at once.
    const res = await fetch('/api/v1/catalog.js?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error();
    const text = await res.text();
    const { siteContent } = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    draft.live = { version: siteContent?.version ?? null, store: siteContent?.store ?? {} };
  } catch (e) {
    draft.live = null;
  }
}

async function loadContent() {
  const data = await api('GET', '/content');
  window.adminDraft = { ...data.draft.store };
  draft.revision = data.draft.revision;
  draft.versions = data.versions;
  draft.unsaved = false;
}

async function loadDraft() {
  await Promise.all([loadContent(), loadLive()]);
  updateBadge();
}

const differs = () => draft.live && window.adminDraft && DRAFT_KEYS.some((k) => (window.adminDraft[k] ?? null) !== (draft.live.store[k] ?? null));
const updateBadge = () => { const badge = $('draftBadge'); if (badge) badge.hidden = !differs(); };

// Saves run one after another, each with the newest draft and revision.
function pushDraft() {
  const generation = draft.generation;
  draft.pending += 1;
  draft.unsaved = true;
  draft.chain = draft.chain.then(async () => {
    if (generation !== draft.generation) return false; // the draft was reloaded since
    try {
      const { revision } = await api('PUT', '/content/draft', { store: window.adminDraft, revision: draft.revision });
      draft.revision = revision;
      if (draft.pending === 1) draft.unsaved = false;
      updateBadge();
      reloadFrames();
      return true;
    } catch (e) {
      if (e.code === 'conflict' || e.status === 400 || e.status === 413) {
        draft.generation += 1;
        await loadDraft().catch(() => {});
        renderDraftViews();
        reloadFrames();
        say(e.code === 'conflict'
          ? 'Somebody else changed the draft. It has been reloaded and your last change was not saved. Please make it again.'
          : `Not saved: ${e.message}`, true);
      } else {
        say(`Not saved yet: ${e.message}`, true);
      }
      return false;
    }
  }).finally(() => { draft.pending -= 1; });
  return draft.chain;
}

// Also called by the website editor in the frame (content.js).
window.adminSaveDraft = function (key, value) {
  if (!window.adminDraft) return Promise.resolve(false);
  if (value == null) delete window.adminDraft[key];
  else window.adminDraft[key] = value;
  return pushDraft();
};

window.addEventListener('beforeunload', (e) => { if (session && draft.unsaved) e.preventDefault(); });

function readDraft(key, fallback) {
  try { return JSON.parse(window.adminDraft[key]) ?? fallback; } catch (e) { return fallback; }
}

async function saveKey(key, value, message) {
  if (await window.adminSaveDraft(key, JSON.stringify(value))) say(message);
}

function needDraft() {
  if (!window.adminDraft) throw new Error('The draft could not be loaded. Please reload the page.');
}

/* ---------- frames ---------- */
function reloadFrames() {
  document.querySelectorAll('iframe[name^="kx"]').forEach((frame) => {
    const src = frame.getAttribute('src');
    if (!src) return;
    try {
      const y = frame.contentWindow.scrollY;
      frame.addEventListener('load', () => frame.contentWindow.scrollTo(0, y), { once: true });
      frame.contentWindow.location.reload();
    } catch (e) {
      frame.src = src; // the frame had gone to another site
    }
  });
}

actions['frame-width'] = (el) => { $(el.dataset.frame).style.width = el.dataset.width; };

actions.preview = (el) => {
  $('previewFrame').style.width = el.dataset.width;
  $('previewFrame').src = el.dataset.url;
};
actions['preview-refresh'] = reloadFrames;
loaders.preview = () => {
  needDraft();
  if (!$('previewFrame').getAttribute('src')) $('previewFrame').src = 'index.html';
};

/* ---------- website editor ---------- */
loaders.siteedit = async () => {
  needDraft();
  await loadProducts();
  const pages = [['index.html', 'Home'], ...catalog.product.filter((p) => p.active).map((p) => [`product.html?id=${encodeURIComponent(p.id)}`, `Product: ${p.name}`]),
    ['category.html', 'Category'], ['rudraksha.html', 'Rudraksha'], ['finder.html', 'Finder'], ['numerology.html', 'Numerology'], ['rashi.html', 'Rashi'], ['about.html', 'About']];
  const select = $('editPage');
  const current = select.value;
  put(select, pages.map(([v, t]) => h`<option value="${v}">${t}</option>`));
  if (pages.some(([v]) => v === current)) select.value = current;
  if (!$('editFrame').getAttribute('src')) $('editFrame').src = select.value;
};
changes['edit-page'] = (el) => { $('editFrame').src = el.value; };
actions['edit-reload'] = () => { $('editFrame').src = $('editPage').value; };
actions['clear-edits'] = async () => {
  needDraft();
  if (!confirm('Website Edit ke saare badlav draft se hat jayenge. Pakka?')) return;
  if (await window.adminSaveDraft('satvikurja_content', null)) say('Website edit ke badlav hata diye gaye.');
};

/* ---------- menus ---------- */
// The same links the pages have before anyone edits them.
const link = (label, href) => ({ label, href, visible: true });
const DEFAULT_MENUS = {
  topNav: [link('Rudraksha', 'rudraksha.html'), link('Energy Stones', 'category.html?cat=gemstone'), link('Spiritual Jewellery', 'category.html?cat=bracelet'),
    link('Gift Hampers', 'category.html?cat=puja'), link('Support', 'about.html')],
  ribbon: [link('Rudraksha', 'rudraksha.html'), link('Gemstones', 'category.html?cat=gemstone'), link('Bracelets', 'category.html?cat=bracelet'),
    link('Yantras', 'category.html?cat=yantra'), link('Vastu Remedies', 'category.html?cat=yantra'), link('Crystals & Stones', 'category.html?cat=mala'),
    link('Jewellery', 'category.html?cat=bracelet'), link('Spiritual Items', 'category.html?cat=puja'), link('Consultancy', 'about.html#consultation'),
    link('Calculators', 'numerology.html')],
};
const readMenus = () => ({ ...structuredClone(DEFAULT_MENUS), ...readDraft('satvikurja_admin_menus', {}) });

// The public pages put menu links into the page as they are.
function checkHref(href) {
  if (!safeUrl(href) || /["'<>\s]/.test(href)) throw new Error('Please enter a page like about.html, or an https:, tel: or mailto: address, without spaces or quotes.');
  return href;
}

function renderMenus() {
  const menus = readMenus();
  [['topNav', 'topNavTable'], ['ribbon', 'ribbonNavTable']].forEach(([key, id]) => {
    put($(id), h`
      <thead><tr><th>Label</th><th>Link</th><th>Order / Action</th></tr></thead>
      <tbody>${menus[key].map((m, i) => h`
        <tr>
          <td><strong>${m.label}</strong></td>
          <td class="muted">${m.href}</td>
          <td><div class="row">
            <button type="button" class="btn-sm-outline" data-act="menu-move" data-menu="${key}" data-i="${i}" data-dir="-1" aria-label="Move up">&uarr;</button>
            <button type="button" class="btn-sm-outline" data-act="menu-move" data-menu="${key}" data-i="${i}" data-dir="1" aria-label="Move down">&darr;</button>
            <button type="button" class="btn-sm-danger" data-act="menu-delete" data-menu="${key}" data-i="${i}" aria-label="Remove">&times;</button>
          </div></td>
        </tr>`)}
      </tbody>`);
  });
}

async function changeMenus(edit, message) {
  needDraft();
  const menus = readMenus();
  edit(menus);
  const saved = saveKey('satvikurja_admin_menus', menus, message);
  renderMenus();
  await saved;
}
actions['menu-move'] = (el) => changeMenus((menus) => {
  const list = menus[el.dataset.menu];
  const i = Number(el.dataset.i);
  const to = i + Number(el.dataset.dir);
  if (to >= 0 && to < list.length) [list[i], list[to]] = [list[to], list[i]];
}, 'Menu order saved to the draft.');
actions['menu-delete'] = (el) => changeMenus((menus) => { menus[el.dataset.menu].splice(Number(el.dataset.i), 1); }, 'Menu item removed from the draft.');
forms.menu = async (form) => {
  const { target, label, page, custom } = formValues(form);
  const href = checkHref(custom.trim() || page);
  await changeMenus((menus) => { menus[target].push(link(label.trim(), href)); }, '✓ Added to the draft menu.');
  form.reset();
};

/* ---------- sub-categories ---------- */
// Copy of the drop-downs in mega-menu.js; the draft holds only the changed ones.
const sub = (label, href) => ({ label, href });
const DEFAULT_SUBCATS = {
  Rudraksha: [sub('Rudraksha Purpose & Rashi Finder', 'rudraksha.html'), sub('1-Mukhi Kaju Rudraksha', 'product.html?id=ek-mukhi-rudraksha'), sub('4-Mukhi Saraswati (Education)', 'product.html?id=char-mukhi-rudraksha'),
    sub('5-Mukhi Nepal Japa Mala', 'product.html?id=panch-mukhi-nepal-mala'), sub('7-Mukhi Mahalakshmi Bead', 'product.html?id=sat-mukhi-rudraksha'), sub('Gauri Shankar Rudraksha', 'product.html?id=gauri-shankar-rudraksha')],
  Gemstones: [sub('Yellow Sapphire (Pukhraj)', 'product.html?id=ceylon-pukhraj'), sub('Blue Sapphire (Neelam)', 'product.html?id=neelam-blue-sapphire'), sub('All Lab-Certified Gemstones', 'category.html?cat=gemstone')],
  Bracelets: [sub('Tiger Eye & 5-Mukhi Bracelet', 'product.html?id=tiger-eye-rudraksha-bracelet'), sub('Golden Pyrite Dhan-Yog', 'product.html?id=pyrite-dhan-bracelet'), sub('Royal Navratna Bracelet', 'product.html?id=navratna-luxury-bracelet'), sub('All Healing Bracelets', 'category.html?cat=bracelet')],
  Yantras: [sub('3D Meru Shri Yantra', 'product.html?id=meru-shri-yantra'), sub('All Vaastu & Yantras', 'category.html?cat=yantra')],
  'Vastu Remedies': [sub('3D Meru Shri Yantra (Panchdhatu)', 'product.html?id=meru-shri-yantra'), sub('Kashi Puja & Vastu Dhoop Set', 'product.html?id=kashi-puja-box')],
  'Crystals & Stones': [sub('Himalayan Sphatik Mala', 'product.html?id=sphatik-mala'), sub('Raw Golden Pyrite', 'product.html?id=pyrite-dhan-bracelet'), sub('Karungali (Ebony) Malai', 'product.html?id=karungali-malai')],
  Jewellery: [sub('Royal Navratna Panchdhatu', 'product.html?id=navratna-luxury-bracelet'), sub('All Spiritual Jewellery', 'category.html?cat=bracelet')],
  'Spiritual Items': [sub('Royal Kashi Puja Box', 'product.html?id=kashi-puja-box'), sub('All Puja Essentials', 'category.html?cat=puja')],
  Consultancy: [sub('Free 10-Min Kundli Consult', 'about.html#consultation'), sub('Kashi Prana Pratishtha Info', 'about.html#promise')],
  Calculators: [sub('All-in-One Spiritual Finder', 'finder.html'), sub('Numerology (Mulank & Bhagyank)', 'numerology.html'), sub('Name & DOB Rashi Finder', 'rashi.html')],
};
const subcatList = (parent) => [...(readDraft('satvikurja_admin_subcats', {})[parent] ?? DEFAULT_SUBCATS[parent] ?? [])];

function renderSubcats() {
  const select = $('scParent');
  if (!select.options.length) put(select, Object.keys(DEFAULT_SUBCATS).map((k) => h`<option value="${k}">${k}</option>`));
  const parent = select.value;
  const list = subcatList(parent);
  put($('subCatTable'), h`
    <thead><tr><th>Sub-Category (${parent})</th><th>Target Link</th><th>Action</th></tr></thead>
    <tbody>${list.length ? list.map((sc, i) => h`
      <tr><td><strong>${sc.label}</strong></td><td class="muted">${sc.href}</td>
        <td><button type="button" class="btn-sm-danger" data-act="subcat-delete" data-i="${i}">Remove</button></td></tr>`)
      : h`<tr><td colspan="3" class="muted">No sub-categories. Add one above!</td></tr>`}
    </tbody>`);
}

async function changeSubcats(parent, list, message) {
  needDraft();
  const saved = saveKey('satvikurja_admin_subcats', { ...readDraft('satvikurja_admin_subcats', {}), [parent]: list }, message);
  renderSubcats();
  await saved;
}
changes['subcat-parent'] = () => { needDraft(); renderSubcats(); };
actions['subcat-delete'] = (el) => {
  const parent = $('scParent').value;
  const list = subcatList(parent);
  list.splice(Number(el.dataset.i), 1);
  return changeSubcats(parent, list, 'Sub-category removed from the draft.');
};
forms.subcat = async (form) => {
  const { parent, label, href } = formValues(form);
  await changeSubcats(parent, [...subcatList(parent), sub(label.trim(), checkHref(href.trim()))], `✓ Sub-category added under ${parent}.`);
  form.elements.label.value = '';
  form.elements.href.value = '';
};

loaders.menus = () => { needDraft(); renderMenus(); renderSubcats(); };

/* ---------- product page studio ---------- */
const PDP_FIELDS = ['certImage', 'certNo', 'desc', 'whoWear', 'careRules', 'descBannerTitle', 'descBannerImg'];

function fillPdp() {
  const saved = readDraft('satvikurja_admin_pdp_custom', {})[$('pdpSelectProd').value] || {};
  PDP_FIELDS.forEach((k) => { $('pdpForm').elements[k].value = saved[k] || ''; });
}
function renderPdp() {
  const select = $('pdpSelectProd');
  const current = select.value;
  put(select, catalog.product.map((p) => h`<option value="${p.id}">${p.name}</option>`));
  if (catalog.product.some((p) => p.id === current)) select.value = current;
  fillPdp();
}
loaders.pdp = async () => { needDraft(); await loadProducts(); renderPdp(); };
changes['pdp-product'] = fillPdp;
forms.pdp = async (form) => {
  needDraft();
  if (!$('pdpSelectProd').value) throw new Error('There is no product to customize yet.');
  const values = formValues(form);
  const map = readDraft('satvikurja_admin_pdp_custom', {});
  map[$('pdpSelectProd').value] = Object.fromEntries(PDP_FIELDS.map((k) => [k, values[k].trim()]));
  await saveKey('satvikurja_admin_pdp_custom', map, '✓ Product page saved to the draft.');
};

/* ---------- banners and offers ---------- */
const SPOT_DEFAULTS = {
  spotHeading: 'Kashi Sanctum Signature Picks', spotBadge: 'Purnima Consecrated', spotTitle: '3D Meru Shri Yantra (Panchdhatu)',
  spotDesc: 'Precision-cast sacred geometry for Vastu harmony and Mahalakshmi abundance.',
};
const PICKS = ['spotMainProd', 'spotSide1', 'spotSide2', 'spotSide3'];

function renderBanners() {
  const form = $('bannersForm');
  const settings = readDraft('satvikurja_admin_settings', {});
  PICKS.forEach((name) => {
    put(form.elements[name], h`<option value="">— as on the page —</option>${catalog.product.filter((p) => p.active).map((p) => h`<option value="${p.id}">${p.name} (${formatINR(p.price)})</option>`)}`);
  });
  [...form.elements].filter((el) => el.name).forEach((el) => { el.value = settings[el.name] || SPOT_DEFAULTS[el.name] || ''; });
}
loaders.banners = async () => { needDraft(); await loadProducts(); renderBanners(); };
forms.banners = async (form) => {
  needDraft();
  const settings = Object.fromEntries(Object.entries(formValues(form)).map(([k, v]) => [k, v.trim()]));
  await saveKey('satvikurja_admin_settings', settings, '✓ Banners and offers saved to the draft.');
};

// After the draft has been replaced, the forms must show the new one.
function renderDraftViews() {
  if (!window.adminDraft || !$('bannersForm')) return;
  renderMenus();
  renderSubcats();
  fillPdp();
  renderBanners();
  renderPublish();
}

/* ---------- publish ---------- */
function renderPublish() {
  $('publishState').textContent = !draft.live ? 'Could not check the live version.'
    : differs() ? 'The draft has changes that visitors do not see yet.' : 'The draft is the same as the live version.';
  put($('versionTable'), h`
    <thead><tr><th>Published (India time)</th><th>By</th><th></th></tr></thead>
    <tbody>${draft.versions.length ? draft.versions.map((v) => h`
      <tr>
        <td>${formatDate(v.published_at)} ${draft.live?.version === v.version ? h`<span class="pill pill-ok">Live</span>` : ''}</td>
        <td>${v.published_by_name || '—'}</td>
        <td><button type="button" class="btn-sm-outline" data-act="restore" data-version="${v.version}">Bring back as draft</button></td>
      </tr>`) : h`<tr><td colspan="3" class="muted">Nothing published yet.</td></tr>`}
    </tbody>`);
}

// Reads the server again, so what is compared and published is what is there.
loaders.publish = async () => {
  await draft.chain;
  if (draft.unsaved && !await pushDraft()) return;
  await loadDraft();
  renderPublish();
};

async function draftAction(path, body) {
  needDraft();
  await draft.chain;
  if (draft.unsaved && !await pushDraft()) return null;
  try {
    return await api('POST', path, { ...body, revision: draft.revision });
  } catch (e) {
    if (e.code === 'conflict') {
      await loadDraft();
      renderDraftViews();
      reloadFrames();
    }
    throw e;
  }
}

actions.publish = async () => {
  if (!confirm('Publish the draft? It will be visible to everyone within about two minutes.')) return;
  if (!await draftAction('/content/publish', {})) return;
  say('✓ Published. Visible to everyone within about two minutes.');
  await loadDraft();
  renderPublish();
};

actions.restore = async (el) => {
  if (!confirm('Replace the draft with this version? Changes in the draft that were not published are lost. Visitors see no change until you publish.')) return;
  if (!await draftAction('/content/restore', { version: Number(el.dataset.version) })) return;
  await loadDraft();
  renderDraftViews();
  reloadFrames();
  say('✓ That version is now the draft.');
};

/* ---------- backup ---------- */
// Catalogue and page edits only: no orders, leads or users.
actions.export = async () => {
  const [{ products }, { media }, content] = await Promise.all([api('GET', '/products'), api('GET', '/media'), api('GET', '/content')]);
  const backup = { exported_at: new Date().toISOString(), products, media, draft: content.draft.store };
  saveFile(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), 'satvikurja-store-backup.json');
  say('✓ Store backup downloaded!');
};
