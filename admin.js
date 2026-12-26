/* ==========================================================
   SATVIK URJA — Admin Panel Controller (Live localStorage Sync)
   ========================================================== */

let products = [...(window.PRODUCTS || [])];
let reels = [...(window.REELS || [])];
let settings = { ...(window.SITE_SETTINGS || {}) };

const DEFAULT_ORDERS = [
  { id: 'ORD-1081', customer: 'Rajeshwar Tiwari', item: 'Siddha 1-Mukhi Kaju Rudraksha', amount: 7499, gotra: 'Bharadwaj', status: 'Energizing in Kashi' },
  { id: 'ORD-1082', customer: 'Ananya Deshmukh', item: 'Raw Golden Pyrite Dhan-Yog Bracelet', amount: 1699, gotra: 'Kashyap', status: 'Dispatched' },
  { id: 'ORD-1083', customer: 'Vikramaditya Singh', item: '3D Meru Shri Yantra (Panchdhatu)', amount: 5999, gotra: 'Vashishtha', status: 'Pending Sankalp' }
];
let orders = JSON.parse(localStorage.getItem('satvikurja_admin_orders') || 'null') || DEFAULT_ORDERS;

function formatINR(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function showToast(msg) {
  const t = document.getElementById('adminToast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

// Tab Switching
window.switchAdminTab = function (tabId) {
  document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.admin-section').forEach(s => s.classList.toggle('active', s.id === `tab-${tabId}`));
  const titles = {
    dashboard: 'Dashboard Overview',
    menus: 'Navigation Menu Builder',
    products: 'Products Manager',
    pdp: 'A-to-Z Product Page Studio',
    banners: 'Banners, Hero & Offers',
    reels: 'Watch & Buy Reels Manager',
    orders: 'Orders & Kashi Energization',
    preview: 'Live Storefront Preview'
  };
  document.getElementById('adminPageTitle').textContent = titles[tabId] || 'Admin';
};

document.querySelectorAll('.admin-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchAdminTab(btn.dataset.tab));
});

// 1. Dashboard KPIs
function renderKpis() {
  const rev = orders.reduce((s, o) => s + o.amount, 0);
  document.getElementById('kpiGrid').innerHTML = `
    <div class="kpi-card"><span>Total Catalog Products</span><strong>${products.length}</strong></div>
    <div class="kpi-card"><span>Active Watch &amp; Buy Reels</span><strong>${reels.length}</strong></div>
    <div class="kpi-card"><span>Orders in Queue</span><strong>${orders.length}</strong></div>
    <div class="kpi-card"><span>Recent Order Value</span><strong>${formatINR(rev)}</strong></div>
  `;
}

// 2. Products CRUD
function saveProducts() {
  localStorage.setItem('satvikurja_admin_products', JSON.stringify(products));
  renderKpis();
  renderProductsTable();
  populateReelProductSelect();
}

function renderProductsTable() {
  const tbl = document.getElementById('adminProductsTable');
  tbl.innerHTML = `
    <thead>
      <tr><th>Image</th><th>Name</th><th>Category</th><th>Planet</th><th>Price</th><th>Actions</th></tr>
    </thead>
    <tbody>
      ${products.map(p => `
        <tr>
          <td><img src="${p.image}" alt="${p.name}" class="tbl-img" /></td>
          <td><strong>${p.name}</strong><br/><small style="color:#5A5A5A;">${p.origin}</small></td>
          <td style="text-transform:capitalize;">${p.category}</td>
          <td>${p.planet}</td>
          <td><strong>${formatINR(p.price)}</strong> <s style="color:#8A8A8A;font-size:0.75rem;">${formatINR(p.mrp)}</s></td>
          <td style="display:flex; gap:6px;">
            <button class="btn-sm-outline" onclick="editProduct('${p.id}')">Edit</button>
            <a class="btn-sm-outline" href="product.html?id=${p.id}" target="_blank" style="text-decoration:none;color:inherit;">View</a>
            <button class="btn-sm-danger" onclick="deleteProduct('${p.id}')">Delete</button>
          </td>
        </tr>
      `).join('')}
    </tbody>
  `;
}

window.openNewProductForm = function () {
  document.getElementById('productEditorCard').style.display = 'block';
  document.getElementById('prodFormTitle').textContent = 'Add New Product';
  document.getElementById('apEditId').value = '';
  document.getElementById('adminProductForm').reset();
};

window.closeProductForm = function () {
  document.getElementById('productEditorCard').style.display = 'none';
};

window.editProduct = function (id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('productEditorCard').style.display = 'block';
  document.getElementById('prodFormTitle').textContent = `Edit: ${p.name}`;
  document.getElementById('apEditId').value = p.id;
  document.getElementById('apName').value = p.name;
  document.getElementById('apCategory').value = p.category;
  document.getElementById('apOrigin').value = p.origin;
  document.getElementById('apPlanet').value = p.planet;
  document.getElementById('apPrice').value = p.price;
  document.getElementById('apMrp').value = p.mrp;
  document.getElementById('apImage').value = p.image;
  document.getElementById('apMantra').value = p.mantra;
  document.getElementById('apDesc').value = p.desc;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteProduct = function (id) {
  products = products.filter(p => p.id !== id);
  saveProducts();
  showToast('Product removed from live store.');
};

document.getElementById('adminProductForm').addEventListener('submit', e => {
  e.preventDefault();
  const editId = document.getElementById('apEditId').value;
  const data = {
    id: editId || 'prod-' + Date.now(),
    name: document.getElementById('apName').value.trim(),
    category: document.getElementById('apCategory').value,
    origin: document.getElementById('apOrigin').value.trim(),
    planet: document.getElementById('apPlanet').value.trim(),
    rating: 4.9,
    reviewsCount: 120,
    price: Number(document.getElementById('apPrice').value),
    mrp: Number(document.getElementById('apMrp').value),
    badge: 'Lab Certified',
    image: document.getElementById('apImage').value,
    gallery: [document.getElementById('apImage').value, 'assets/hero-rudraksha.jpg'],
    desc: document.getElementById('apDesc').value.trim(),
    mantra: document.getElementById('apMantra').value.trim(),
    vidhi: 'Wear on an auspicious morning after bathing and chanting the Beej Mantra 108 times.',
    benefits: ['Energized with Kashi Prana Pratishtha.', '100% Natural & ISO Lab Certified.'],
    variants: ['Standard Energized Edition', '925 Silver Capping']
  };

  if (editId) {
    const idx = products.findIndex(p => p.id === editId);
    if (idx !== -1) products[idx] = { ...products[idx], ...data };
  } else {
    products.unshift(data);
  }
  saveProducts();
  closeProductForm();
  showToast('✓ Product saved & synced to live storefront!');
});

// 3. Banners, Spotlight & Offers
function loadBannersForm() {
  const opts = products.map(p => `<option value="${p.id}">${p.name} (${formatINR(p.price)})</option>`).join('');
  ['setSpotMainProd', 'setSpotSide1', 'setSpotSide2', 'setSpotSide3'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = opts;
  });

  document.getElementById('setAnnouncement').value = settings.announcement || '';
  document.getElementById('setHeroTitle').value = settings.heroTitle || '';
  document.getElementById('setHeroSubtitle').value = settings.heroSubtitle || '';
  document.getElementById('setPaydayTitle').value = settings.paydayTitle || '';
  document.getElementById('setPaydaySave').value = settings.paydaySave || '';
  document.getElementById('setUrgency').value = settings.urgencyText || '';

  document.getElementById('setSpotHeading').value = settings.spotHeading || 'Kashi Sanctum Signature Picks';
  document.getElementById('setSpotBadge').value = settings.spotBadge || 'Purnima Consecrated';
  document.getElementById('setSpotTitle').value = settings.spotTitle || '3D Meru Shri Yantra (Panchdhatu)';
  document.getElementById('setSpotDesc').value = settings.spotDesc || 'Precision-cast sacred geometry for Vastu harmony and Mahalakshmi abundance.';
  if (settings.spotMainProd) document.getElementById('setSpotMainProd').value = settings.spotMainProd;
  if (settings.spotSide1) document.getElementById('setSpotSide1').value = settings.spotSide1;
  if (settings.spotSide2) document.getElementById('setSpotSide2').value = settings.spotSide2;
  if (settings.spotSide3) document.getElementById('setSpotSide3').value = settings.spotSide3;
  document.getElementById('setHeroMedia').value = settings.heroMedia || '';
  document.getElementById('setConsultMedia').value = settings.consultMedia || '';
  document.getElementById('setSpotMedia').value = settings.spotMedia || '';
  document.getElementById('setPdpBannerMedia').value = settings.pdpBannerMedia || '';
}

document.getElementById('adminBannersForm').addEventListener('submit', e => {
  e.preventDefault();
  settings = {
    announcement: document.getElementById('setAnnouncement').value.trim(),
    heroTitle: document.getElementById('setHeroTitle').value.trim(),
    heroSubtitle: document.getElementById('setHeroSubtitle').value.trim(),
    paydayTitle: document.getElementById('setPaydayTitle').value.trim(),
    paydaySave: document.getElementById('setPaydaySave').value.trim(),
    urgencyText: document.getElementById('setUrgency').value.trim(),
    spotHeading: document.getElementById('setSpotHeading').value.trim(),
    spotBadge: document.getElementById('setSpotBadge').value.trim(),
    spotTitle: document.getElementById('setSpotTitle').value.trim(),
    spotDesc: document.getElementById('setSpotDesc').value.trim(),
    spotMainProd: document.getElementById('setSpotMainProd').value,
    spotSide1: document.getElementById('setSpotSide1').value,
    spotSide2: document.getElementById('setSpotSide2').value,
    spotSide3: document.getElementById('setSpotSide3').value,
    heroMedia: document.getElementById('setHeroMedia').value.trim(),
    consultMedia: document.getElementById('setConsultMedia').value.trim(),
    spotMedia: document.getElementById('setSpotMedia').value.trim(),
    pdpBannerMedia: document.getElementById('setPdpBannerMedia').value.trim()
  };
  localStorage.setItem('satvikurja_admin_settings', JSON.stringify(settings));
  showToast('✓ Banners & Kashi Sanctum Signature Picks updated live!');
});

// 4. Reels CRUD
function populateReelProductSelect() {
  document.getElementById('arProductId').innerHTML = products.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
}

function renderReelsTable() {
  document.getElementById('adminReelsTable').innerHTML = `
    <thead><tr><th>Thumb</th><th>Title</th><th>Tag</th><th>Linked Product</th><th>Action</th></tr></thead>
    <tbody>
      ${reels.map(r => {
        const prod = products.find(p => p.id === r.productId);
        return `
          <tr>
            <td><img src="${r.thumb}" class="tbl-img" /></td>
            <td><strong>${r.title}</strong></td>
            <td>${r.tag}</td>
            <td>${prod ? prod.name : r.productId}</td>
            <td><button class="btn-sm-danger" onclick="deleteReel('${r.id}')">Remove</button></td>
          </tr>
        `;
      }).join('')}
    </tbody>
  `;
}

window.deleteReel = function (id) {
  reels = reels.filter(r => r.id !== id);
  localStorage.setItem('satvikurja_admin_reels', JSON.stringify(reels));
  renderReelsTable();
  renderKpis();
  showToast('Reel removed.');
};

document.getElementById('adminReelForm').addEventListener('submit', e => {
  e.preventDefault();
  reels.unshift({
    id: 'reel-' + Date.now(),
    title: document.getElementById('arTitle').value.trim(),
    tag: document.getElementById('arTag').value.trim(),
    productId: document.getElementById('arProductId').value,
    thumb: document.getElementById('arThumb').value,
    duration: '0:50',
    views: '12K',
    summary: 'Watch this sacred guide and shop the featured Kashi-energized product directly.'
  });
  localStorage.setItem('satvikurja_admin_reels', JSON.stringify(reels));
  e.target.reset();
  renderReelsTable();
  renderKpis();
  showToast('✓ New Watch & Buy Reel published!');
});

// 5. Orders Table
function renderOrdersTable() {
  document.getElementById('adminOrdersTable').innerHTML = `
    <thead><tr><th>Order ID</th><th>Devotee</th><th>Product</th><th>Gotra</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>
      ${orders.map((o, idx) => `
        <tr>
          <td><strong>${o.id}</strong></td>
          <td>${o.customer}</td>
          <td>${o.item}</td>
          <td>${o.gotra}</td>
          <td><strong>${formatINR(o.amount)}</strong></td>
          <td>
            <select onchange="updateOrderStatus(${idx}, this.value)" style="padding:5px 8px; border-radius:6px; border:1px solid #F4DB18;">
              ${['Pending Sankalp', 'Energizing in Kashi', 'Dispatched', 'Delivered'].map(st => `<option ${o.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </td>
        </tr>
      `).join('')}
    </tbody>
  `;
}

window.updateOrderStatus = function (idx, val) {
  orders[idx].status = val;
  localStorage.setItem('satvikurja_admin_orders', JSON.stringify(orders));
  showToast(`Order ${orders[idx].id} updated to "${val}"`);
};

// 0. Navigation Menu Builder
const DEFAULT_MENUS = {
  topNav: [
    { label: 'Rudraksha', href: 'rudraksha.html', visible: true },
    { label: 'Energy Stones', href: 'category.html?cat=gemstone', visible: true },
    { label: 'Spiritual Jewellery', href: 'category.html?cat=bracelet', visible: true },
    { label: 'Gift Hampers', href: 'category.html?cat=puja', visible: true },
    { label: 'Support', href: 'about.html', visible: true }
  ],
  ribbon: [
    { label: '☸ Rudraksha', href: 'rudraksha.html', visible: true },
    { label: '💎 Gemstones', href: 'category.html?cat=gemstone', visible: true },
    { label: '📿 Bracelets', href: 'category.html?cat=bracelet', visible: true },
    { label: '✡ Yantras', href: 'category.html?cat=yantra', visible: true },
    { label: 'Vastu Remedies', href: 'category.html?cat=yantra', visible: true },
    { label: 'Crystals & Stones', href: 'category.html?cat=mala', visible: true },
    { label: 'Jewellery', href: 'category.html?cat=bracelet', visible: true },
    { label: 'Spiritual Items', href: 'category.html?cat=puja', visible: true },
    { label: 'Consultancy', href: 'about.html#consultation', visible: true },
    { label: 'Calculators', href: 'numerology.html', visible: true }
  ]
};
let menus = JSON.parse(localStorage.getItem('satvikurja_admin_menus') || 'null') || DEFAULT_MENUS;

function saveMenus() {
  localStorage.setItem('satvikurja_admin_menus', JSON.stringify(menus));
  renderMenuTables();
}

function renderMenuTables() {
  const renderOne = (key, elId) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = `
      <thead><tr><th>Label</th><th>Link</th><th>Order / Action</th></tr></thead>
      <tbody>
        ${menus[key].map((m, i) => `
          <tr>
            <td><strong>${m.label}</strong></td>
            <td style="font-size:0.75rem; color:#5A5A5A;">${m.href}</td>
            <td style="display:flex; gap:4px;">
              <button class="btn-sm-outline" onclick="moveMenuItem('${key}', ${i}, -1)">&uarr;</button>
              <button class="btn-sm-outline" onclick="moveMenuItem('${key}', ${i}, 1)">&darr;</button>
              <button class="btn-sm-danger" onclick="deleteMenuItem('${key}', ${i})">&times;</button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    `;
  };
  renderOne('topNav', 'topNavTable');
  renderOne('ribbon', 'ribbonNavTable');
}

window.moveMenuItem = function (key, idx, dir) {
  const arr = menus[key];
  const target = idx + dir;
  if (target < 0 || target >= arr.length) return;
  [arr[idx], arr[target]] = [arr[target], arr[idx]];
  saveMenus();
  showToast('Menu order updated!');
};

window.deleteMenuItem = function (key, idx) {
  menus[key].splice(idx, 1);
  saveMenus();
  showToast('Menu item removed.');
};

document.getElementById('adminMenuForm').addEventListener('submit', e => {
  e.preventDefault();
  const target = document.getElementById('amTarget').value;
  const label = document.getElementById('amLabel').value.trim();
  const custom = document.getElementById('amCustomHref').value.trim();
  const href = custom || document.getElementById('amHrefSelect').value;
  menus[target].push({ label, href, visible: true });
  saveMenus();
  e.target.reset();
  showToast(`✓ "${label}" added to live navigation!`);
});

// Sub-Category Dropdown Manager
const DEFAULT_SUBCATS = {
  Rudraksha: [
    { label: 'Rudraksha Purpose & Rashi Finder', href: 'rudraksha.html' },
    { label: '1-Mukhi Kaju Rudraksha', href: 'product.html?id=ek-mukhi-rudraksha' },
    { label: '4-Mukhi Saraswati (Education)', href: 'product.html?id=char-mukhi-rudraksha' },
    { label: '5-Mukhi Nepal Japa Mala', href: 'product.html?id=panch-mukhi-nepal-mala' },
    { label: '7-Mukhi Mahalakshmi Bead', href: 'product.html?id=sat-mukhi-rudraksha' }
  ],
  Gemstones: [
    { label: 'Yellow Sapphire (Pukhraj)', href: 'product.html?id=ceylon-pukhraj' },
    { label: 'Blue Sapphire (Neelam)', href: 'product.html?id=neelam-blue-sapphire' },
    { label: 'All Lab-Certified Gemstones', href: 'category.html?cat=gemstone' }
  ],
  Bracelets: [
    { label: 'Tiger Eye & 5-Mukhi Bracelet', href: 'product.html?id=tiger-eye-rudraksha-bracelet' },
    { label: 'Golden Pyrite Dhan-Yog', href: 'product.html?id=pyrite-dhan-bracelet' },
    { label: 'Royal Navratna Bracelet', href: 'product.html?id=navratna-luxury-bracelet' }
  ]
};
let subCats = JSON.parse(localStorage.getItem('satvikurja_admin_subcats') || 'null') || DEFAULT_SUBCATS;

function renderSubCatTable() {
  const parent = document.getElementById('scParent').value;
  const list = subCats[parent] || [];
  document.getElementById('subCatTable').innerHTML = `
    <thead><tr><th>Sub-Category (${parent})</th><th>Target Link</th><th>Action</th></tr></thead>
    <tbody>
      ${list.length ? list.map((sc, i) => `
        <tr>
          <td><strong>${sc.label}</strong></td>
          <td style="font-size:0.78rem; color:#5A5A5A;">${sc.href}</td>
          <td><button class="btn-sm-danger" onclick="deleteSubCat('${parent}', ${i})">Remove</button></td>
        </tr>
      `).join('') : '<tr><td colspan="3" style="color:#5A5A5A;">No custom sub-categories yet. Add one above!</td></tr>'}
    </tbody>
  `;
}

window.deleteSubCat = function (parent, idx) {
  subCats[parent].splice(idx, 1);
  localStorage.setItem('satvikurja_admin_subcats', JSON.stringify(subCats));
  renderSubCatTable();
  showToast('Sub-category removed.');
};

document.getElementById('scParent').addEventListener('change', renderSubCatTable);
document.getElementById('adminSubCatForm').addEventListener('submit', e => {
  e.preventDefault();
  const parent = document.getElementById('scParent').value;
  if (!subCats[parent]) subCats[parent] = [];
  subCats[parent].push({
    label: document.getElementById('scLabel').value.trim(),
    href: document.getElementById('scHref').value.trim()
  });
  localStorage.setItem('satvikurja_admin_subcats', JSON.stringify(subCats));
  document.getElementById('scLabel').value = '';
  document.getElementById('scHref').value = '';
  renderSubCatTable();
  showToast(`✓ Sub-category added under ${parent}!`);
});

// 2B. A-to-Z Product Page Studio (Cert Upload, Custom Desc & Desc Banner)
let pdpCustomMap = JSON.parse(localStorage.getItem('satvikurja_admin_pdp_custom') || '{}');
let tempCertDataUrl = '';
let tempBannerDataUrl = '';

function initPdpStudio() {
  const sel = document.getElementById('pdpSelectProd');
  if (!sel) return;
  sel.innerHTML = products.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
  loadPdpStudioFields();
  sel.addEventListener('change', loadPdpStudioFields);
}

function loadPdpStudioFields() {
  const id = document.getElementById('pdpSelectProd').value;
  const saved = pdpCustomMap[id] || {};
  tempCertDataUrl = saved.certImage || '';
  tempBannerDataUrl = saved.descBannerImg || '';
  document.getElementById('pdpCertStatus').textContent = tempCertDataUrl ? '✓ Custom Certificate Image Uploaded' : '';
  document.getElementById('pdpCertNo').value = saved.certNo || '';
  document.getElementById('pdpCustomDesc').value = saved.desc || '';
  document.getElementById('pdpWhoWear').value = saved.whoWear || '';
  document.getElementById('pdpCareRules').value = saved.careRules || '';
  document.getElementById('pdpDescBannerTitle').value = saved.descBannerTitle || '';
  document.getElementById('pdpDescBannerImg').value = saved.descBannerImg && !saved.descBannerImg.startsWith('data:') ? saved.descBannerImg : '';
}

document.getElementById('pdpCertFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    tempCertDataUrl = reader.result;
    document.getElementById('pdpCertStatus').textContent = `✓ Selected: ${file.name}`;
  };
  reader.readAsDataURL(file);
});

document.getElementById('pdpDescBannerFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { tempBannerDataUrl = reader.result; };
  reader.readAsDataURL(file);
});

document.getElementById('adminPdpForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('pdpSelectProd').value;
  const imgUrl = document.getElementById('pdpDescBannerImg').value.trim();
  pdpCustomMap[id] = {
    certImage: tempCertDataUrl,
    certNo: document.getElementById('pdpCertNo').value.trim(),
    desc: document.getElementById('pdpCustomDesc').value.trim(),
    whoWear: document.getElementById('pdpWhoWear').value.trim(),
    careRules: document.getElementById('pdpCareRules').value.trim(),
    descBannerTitle: document.getElementById('pdpDescBannerTitle').value.trim(),
    descBannerImg: imgUrl || tempBannerDataUrl
  };
  localStorage.setItem('satvikurja_admin_pdp_custom', JSON.stringify(pdpCustomMap));
  showToast('✓ Product Page customization saved live!');
});

window.setPreviewUrl = function (url, width) {
  const f = document.getElementById('adminPreviewFrame');
  if (!f) return;
  f.style.width = width;
  f.src = url;
};

window.refreshPreviewFrame = function () {
  const f = document.getElementById('adminPreviewFrame');
  if (f) f.src = f.src;
};

document.getElementById('exportBackupBtn').addEventListener('click', () => {
  const backup = { products, reels, settings, menus, subCats, pdpCustomMap, orders };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'satvikurja-store-backup.json';
  a.click();
  showToast('✓ Store backup downloaded!');
});

// Reset Defaults
document.getElementById('resetDefaultsBtn').addEventListener('click', () => {
  localStorage.removeItem('satvikurja_admin_products');
  localStorage.removeItem('satvikurja_admin_reels');
  localStorage.removeItem('satvikurja_admin_settings');
  localStorage.removeItem('satvikurja_admin_orders');
  localStorage.removeItem('satvikurja_admin_menus');
  localStorage.removeItem('satvikurja_admin_subcats');
  localStorage.removeItem('satvikurja_admin_pdp_custom');
  location.reload();
});

// Init
renderKpis();
renderMenuTables();
renderSubCatTable();
initPdpStudio();
renderProductsTable();
loadBannersForm();
populateReelProductSelect();
renderReelsTable();
renderOrdersTable();
