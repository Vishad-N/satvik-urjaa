/* ==========================================================
   SATVIK URJA — Dedicated Product Landing Page Logic
   ========================================================== */

const PRODUCTS = window.PRODUCTS || [];
const REELS = window.REELS || [];
let cart = JSON.parse(localStorage.getItem('satvikurja_cart') || '[]');

const params = new URLSearchParams(window.location.search);
const productId = params.get('id') || (PRODUCTS[0] && PRODUCTS[0].id);
const product = PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0];

const DEFAULT_REVIEWS = [
  {
    author: 'Rajeshwar Tiwari',
    city: 'Varanasi, UP',
    rating: 5,
    date: '12 Dec 2026',
    title: 'असली और अत्यंत प्रभावशाली (Genuine & Powerful)',
    comment: 'Came with proper ISO lab certificate and Kashi Prana Pratishtha card. The saffron packaging and bead quality feel truly royal.'
  },
  {
    author: 'Ananya Deshmukh',
    city: 'Pune, MH',
    rating: 5,
    date: '04 Dec 2026',
    title: 'Felt immediate peace & clarity',
    comment: 'Booked the free Kundli consult before ordering. Their Acharya guided me well on the exact wearing vidhi and Beej mantra.'
  },
  {
    author: 'Vikramaditya Singh',
    city: 'Jaipur, RJ',
    rating: 5,
    date: '26 Nov 2026',
    title: 'Best Indian astrology store experience',
    comment: 'Zero synthetic polish, authentic origin, and fast insured delivery. Highly recommended for genuine Vedic remedies.'
  }
];

let selectedVariantIndex = 0;
let qty = 1;

function formatINR(num) {
  return '₹' + num.toLocaleString('en-IN');
}

function showToast(msg) {
  const toastEl = document.getElementById('toast');
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

// Render PDP Hero
function renderPdpHero() {
  if (!product) return;
  document.title = `${product.name} | Satvik Urja सात्विक ऊर्जा`;
  document.getElementById('crumbName').textContent = product.name;

  const gallery = product.gallery && product.gallery.length ? product.gallery : [product.image];
  const savings = Math.round(((product.mrp - product.price) / product.mrp) * 100);
  const variants = product.variants || ['Standard Energized Edition'];

  const sameCat = PRODUCTS.filter((p) => p.category === product.category && p.id !== product.id);
  const extras = PRODUCTS.filter((p) => p.category !== product.category && p.id !== product.id);
  const siblings = [...sameCat, ...extras].slice(0, 6);
  const siblingsHtml = siblings.length ? `
    <div class="pdp-siblings-block">
      <div class="pdp-sib-head">
        <label class="option-label" style="margin:0;">Recommended Similar Sacred Items:</label>
        <div class="pdp-sib-arrows">
          <button type="button" class="sib-arrow" id="sibPrevBtn" aria-label="Scroll Left">&lsaquo;</button>
          <button type="button" class="sib-arrow" id="sibNextBtn" aria-label="Scroll Right">&rsaquo;</button>
        </div>
      </div>
      <div class="pdp-siblings-grid" id="pdpSiblingsTrack">
        ${siblings.map(s => `
          <a href="product.html?id=${s.id}" class="pdp-sibling-card" draggable="false">
            <img src="${s.image}" alt="${s.name}" draggable="false" />
            <div>
              <strong>${s.name}</strong>
              <div class="pdp-sibling-price"><b>${formatINR(s.price)}</b> <s>${formatINR(s.mrp)}</s></div>
            </div>
          </a>
        `).join('')}
      </div>
    </div>
  ` : '';

  document.getElementById('pdpHero').innerHTML = `
    <div class="pdp-gallery">
      <div class="pdp-main-img-wrap" id="pdpMainImgWrap">
        <img src="${gallery[0]}" alt="${product.name}" id="pdpMainImg" />
        <button type="button" class="pdp-gal-arrow prev" id="pdpPrevImgBtn" aria-label="Previous image">&lsaquo;</button>
        <button type="button" class="pdp-gal-arrow next" id="pdpNextImgBtn" aria-label="Next image">&rsaquo;</button>
        <span class="product-badge">${product.badge}</span>
        <span class="product-planet">${product.planet}</span>
      </div>
      <div class="pdp-thumbs" id="pdpThumbsTrack">
        ${gallery
          .map(
            (img, i) => `
          <button class="pdp-thumb ${i === 0 ? 'active' : ''}" onclick="switchPdpImg('${img}', this)">
            <img src="${img}" alt="${product.name} view ${i + 1}" />
          </button>
        `
          )
          .join('')}
      </div>

      <!-- Satvik Urja vs Other Brands Comparison Card -->
      <div class="pdp-compare-card">
        <div class="compare-col good">
          <div class="compare-head"><span class="cmp-badge green">&#10004;</span> Satvik Urja</div>
          <ul>
            <li>100% Authentic, ISO Lab Certified</li>
            <li>Sourced directly from Nepal &amp; Ceylon</li>
            <li>Infused with Kashi Prana Pratishtha</li>
            <li>Brings Real, Powerful Results</li>
          </ul>
        </div>
        <div class="compare-col bad">
          <div class="compare-head"><span class="cmp-badge red">&#10006;</span> Other Brands</div>
          <ul>
            <li>Factory Made, Fake Low Grade</li>
            <li>Artificially Dyed or Heated</li>
            <li>No Spiritual or Healing Value</li>
            <li>Lacks Divine Energy</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="pdp-info">
      <div class="pdp-origin-row">
        <span class="section-kicker">${product.origin}</span>
        <span class="pdp-rating-pill">${window.CATALOG ? '★ Reviews' : '★ Sample rating (preview)'}</span>
      </div>

      <h1 class="pdp-title">${product.name}</h1>
      
      <p class="pdp-short-desc">${product.desc}</p>

      <div class="pdp-price-box">
        <span class="pdp-price">${formatINR(product.price)}</span>
        <span class="pdp-mrp">${formatINR(product.mrp)}</span>
        <span class="pdp-save">Save ${savings}%</span>
      </div>

      <div class="pdp-trust-marquee">
        <div class="pdp-trust-marquee-track">
          <span>🔱 100% Original Certified Product</span>
          <span>🔱 Kashi Prana Pratishtha Included</span>
          <span>🔱 100% Original Certified Product</span>
          <span>🔱 X-Ray &amp; ISO Lab Verified</span>
        </div>
      </div>

      <div class="pdp-action-cards">
        <div class="pdp-action-row">
          <div class="pdp-action-left"><span>📹</span> Get real photos/videos on WhatsApp</div>
          <button type="button" class="btn-wa-green" onclick="openWaRequestModal()">Get Now 💬</button>
        </div>
        <div class="pdp-action-row">
          <div class="pdp-action-left"><span>💬</span> Talk to our Rudraksha &amp; Ratna Expert</div>
          <button type="button" class="btn-expert-purple" onclick="openExpertChat()">Chat Now 💬</button>
        </div>
        <div class="pdp-urgency-strip">⏰ Last 63 Units Left &bull; Dispatching Today from Kashi ⏰</div>
      </div>
      ${siblingsHtml}

      <div class="pdp-mantra-strip" ${product.mantra ? '' : 'style="display:none"'}>
        <div>
          <span class="mantra-label">Siddha Beej Mantra:</span>
          <strong class="mantra-text">${product.mantra}</strong>
        </div>
        <span class="siddha-tag">✓ Kashi Energized</span>
      </div>

      <div class="pdp-option-block" ${variants.length ? '' : 'style="display:none"'}>
        <label class="option-label">Select Variant / Setting:</label>
        <div class="variant-pills" id="variantPills">
          ${variants
            .map(
              (v, i) => `
            <button class="variant-pill ${i === 0 ? 'active' : ''}" onclick="selectVariant(${i}, this)">${v}</button>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="pdp-option-block">
        <label class="option-label" for="sankalpGotra">Sankalp Name &amp; Gotra (For Free Prana Pratishtha):</label>
        <input type="text" id="sankalpGotra" class="pdp-input" placeholder="e.g. Aarav Sharma • Kashyap Gotra (Optional)" />
      </div>

      <div class="pdp-buy-row">
        <div class="pdp-qty-box">
          <button onclick="changePdpQty(-1)">-</button>
          <span id="pdpQtyVal">1</span>
          <button onclick="changePdpQty(1)">+</button>
        </div>
        <button class="btn-saffron pdp-add-btn" onclick="addPdpToCart()">Add to Sacred Bag</button>
        <button class="btn-outline-maroon" onclick="buyNowPdp()">Buy Now</button>
      </div>

      <div class="pdp-option-block">
        <label class="option-label" for="pdpPincode">Check Delivery Availability:</label>
        <div class="pdp-pincode-box">
          <input type="text" id="pdpPincode" maxlength="6" placeholder="Enter 6-digit Pincode (e.g. 400001)" />
          <button type="button" class="btn-saffron-sm" onclick="checkPdpPincode()">Check</button>
        </div>
        <div class="pdp-pincode-msg" id="pdpPincodeMsg">✓ Free Insured Express Delivery Pan-India</div>
      </div>

      <div class="pdp-guarantees">
        <div class="g-item"><span>📜</span> ISO Lab Certificate Included</div>
        <div class="g-item"><span>🕉️</span> Energized in Kashi Before Dispatch</div>
        <div class="g-item"><span>🚚</span> Insured Express Pan-India Delivery</div>
      </div>
      <button class="btn-outline-maroon" style="margin-top:14px; width:100%;" onclick="openLabCertModal()">📜 View Sample ISO Lab &amp; Prana Pratishtha Certificate</button>

      <!-- Original 8-Item Interactive Product Accordion (Scrolls beside Sticky Image) -->
      <div class="pdp-accordion" id="pdpAccordion">
        <div class="pdp-acc-item open" ${(product.benefits || []).length ? '' : 'style="display:none"'}>
          <button type="button" class="pdp-acc-btn">Spiritual Benefits (वैदिक लाभ) <span>+</span></button>
          <div class="pdp-acc-body">
            <ul>${(product.benefits || []).map(b => `<li>• ${b}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="pdp-acc-item" ${product.vidhi ? '' : 'style="display:none"'}>
          <button type="button" class="pdp-acc-btn">How to Wear &amp; Energize? (धारण विधि) <span>+</span></button>
          <div class="pdp-acc-body"><p>${product.vidhi}</p></div>
        </div>
        <div class="pdp-acc-item">
          <button type="button" class="pdp-acc-btn">Best Day &amp; Mantra to Wear <span>+</span></button>
          <div class="pdp-acc-body"><p>Best worn during Shukla Paksha morning after bathing.${product.mantra ? ` Chant <strong>${product.mantra}</strong> 108 times facing East/North-East.` : ''}</p></div>
        </div>
        <div class="pdp-acc-item">
          <button type="button" class="pdp-acc-btn">Product Specification &amp; Origin <span>+</span></button>
          <div class="pdp-acc-body"><p>${product.origin ? `<strong>Origin:</strong> ${product.origin} &bull; ` : ''}${product.planet ? `<strong>Ruling Graha:</strong> ${product.planet} &bull; ` : ''}<strong>Testing:</strong> 100% Natural, ISO/IGL Lab Verified.</p></div>
        </div>
        <div class="pdp-acc-item">
          <button type="button" class="pdp-acc-btn">Royal Kashi Packaging <span>+</span></button>
          <div class="pdp-acc-body"><p>Arrives in a velvet-lined Satvik Urja temple box with Gangajal vial, Kumkum, ISO Lab Certificate, and Beej Mantra guide card.</p></div>
        </div>
        <div class="pdp-acc-item">
          <button type="button" class="pdp-acc-btn">Returns &amp; Exchanges <span>+</span></button>
          <div class="pdp-acc-body"><p>7-day hassle-free exchange or return if the seal is intact. Insured transit replacement for any shipping damage.</p></div>
        </div>
        <div class="pdp-acc-item">
          <button type="button" class="pdp-acc-btn">Vedic Disclaimer <span>+</span></button>
          <div class="pdp-acc-body"><p>Natural Rudraksha and gemstones vary slightly in shape, shade, and texture—a mark of 100% authenticity. Results complement personal karma and devotion.</p></div>
        </div>
      </div>
    </div>
  `;

  const acc = document.getElementById('pdpAccordion');
  if (acc) {
    acc.addEventListener('click', (e) => {
      const btn = e.target.closest('.pdp-acc-btn');
      if (!btn) return;
      btn.closest('.pdp-acc-item').classList.toggle('open');
    });
  }

  // Premium Auto-Scroll + Mouse Drag + Arrow Carousel for Recommended Items
  const track = document.getElementById('pdpSiblingsTrack');
  if (track) {
    let paused = false;
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let dragged = false;

    const stepScroll = () => {
      if (paused || isDown) return;
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: 235, behavior: 'smooth' });
      }
    };

    const autoTimer = setInterval(stepScroll, 2200);
    track.addEventListener('mouseenter', () => { paused = true; });
    track.addEventListener('mouseleave', () => { paused = false; isDown = false; });

    track.addEventListener('mousedown', (e) => {
      isDown = true;
      dragged = false;
      startX = e.pageX - track.offsetLeft;
      scrollLeft = track.scrollLeft;
      track.classList.add('dragging');
    });
    window.addEventListener('mouseup', () => {
      isDown = false;
      track.classList.remove('dragging');
    });
    track.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - track.offsetLeft;
      const walk = (x - startX) * 1.4;
      if (Math.abs(walk) > 6) dragged = true;
      track.scrollLeft = scrollLeft - walk;
    });
    track.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (dragged) e.preventDefault();
      });
    });

    const prevBtn = document.getElementById('sibPrevBtn');
    const nextBtn = document.getElementById('sibNextBtn');
    if (prevBtn) prevBtn.addEventListener('click', () => track.scrollBy({ left: -235, behavior: 'smooth' }));
    if (nextBtn) nextBtn.addEventListener('click', () => track.scrollBy({ left: 235, behavior: 'smooth' }));
  }
}

window.switchPdpImg = function (src, btn) {
  document.getElementById('pdpMainImg').src = src;
  document.querySelectorAll('.pdp-thumb').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
};

window.selectVariant = function (idx, btn) {
  selectedVariantIndex = idx;
  document.querySelectorAll('.variant-pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
};

window.changePdpQty = function (delta) {
  qty = Math.max(1, qty + delta);
  document.getElementById('pdpQtyVal').textContent = qty;
};

// Render Deep Discussion (Origin, Benefits, Vidhi, Authenticity)
function renderPdpDiscussion() {
  const benefitsHtml = (product.benefits || [])
    .map((b) => `<li><span class="check-saffron">✦</span> ${b}</li>`)
    .join('');

  document.getElementById('pdpDiscussion').innerHTML = `
    <div class="section-header">
      <span class="section-kicker">संपूर्ण विवरण &bull; IN-DEPTH PRODUCT DISCUSSION</span>
      <h2 class="section-title">Origin, Astrological Power &amp; Wearing Vidhi</h2>
    </div>

    <div class="discussion-grid">
      <div class="discussion-card">
        <h3>1. कहाँ से आता है और प्रमाणिकता (Origin &amp; Sourcing)</h3>
        ${product.origin ? `<p><strong>Source:</strong> ${product.origin}</p>` : ''}
        ${product.planet ? `<p><strong>Ruling Graha / Deity:</strong> ${product.planet}</p>` : ''}
        <p>Every piece is ethically sourced directly from verified Himalayan, Sri Lankan, or South Indian artisan Guilds—never synthetic, never dyed, and X-ray/gemology tested for 100% natural internal structure.</p>
      </div>

      <div class="discussion-card">
        <h3>2. वैदिक लाभ (Key Benefits &amp; Energy)</h3>
        <ul class="benefits-list">${benefitsHtml}</ul>
      </div>

      <div class="discussion-card">
        <h3>3. धारण विधि एवं मंत्र (How to Wear &amp; Energize)</h3>
        <p>${product.vidhi}</p>
        <div class="vidhi-mantra-box" ${product.mantra ? '' : 'style="display:none"'}>
          <span>Chant 108x:</span>
          <strong>${product.mantra}</strong>
        </div>
      </div>
    </div>

    <table class="pdp-specs-table">
      <tr><th>Product Name</th><td>${product.name}</td></tr>
      ${product.origin ? `<tr><th>Origin &amp; Authenticity</th><td>${product.origin} (100% Natural, ISO Lab Certified)</td></tr>` : ''}
      ${product.planet ? `<tr><th>Ruling Planet / Deity</th><td>${product.planet}</td></tr>` : ''}
      ${product.mantra ? `<tr><th>Siddha Beej Mantra</th><td>${product.mantra}</td></tr>` : ''}
      <tr><th>Energization</th><td>Complimentary Kashi Rudrabhishekam &amp; Prana Pratishtha</td></tr>
    </table>

    <div class="pdp-rich-desc-box">
      <div class="pdp-rich-desc-head">
        <div>
          <span class="section-kicker">विस्तृत विवरण &bull; SATVIK URJA SACRED DOSSIER</span>
          <h3>About ${product.name} — Vedic Significance, Eligibility &amp; Care</h3>
        </div>
        <button type="button" class="btn-outline-maroon" style="padding:7px 14px; font-size:0.78rem;" onclick="toggleCustomDescEditor()">+ Add / Edit Description</button>
      </div>
      <div id="pdpFullDescContent" class="pdp-rich-desc-body"></div>
      <div class="pdp-original-blocks">
        <div class="pdp-orig-card">
          <h4>✨ Who Should Wear This? (कौन धारण करे)</h4>
          <p>Specially recommended for devotees seeking ${product.planet ? `${product.planet} ` : ''}balance, mental clarity, career stability, and daily spiritual protection.</p>
        </div>
        <div class="pdp-orig-card">
          <h4>🕉️ Kashi 3-Step Siddhi Ritual</h4>
          <p>1. X-Ray &amp; Lab Verification &rarr; 2. Panchamrit &amp; Gangajal Snan &rarr; 3. ${product.mantra ? `108x <strong>${product.mantra}</strong> ` : ''}Sankalp before dispatch.</p>
        </div>
        <div class="pdp-orig-card">
          <h4>🌿 Do's &amp; Don'ts (धारण नियम)</h4>
          <p>Wear after morning bath with clean hands. Avoid harsh soaps or swimming; nourish natural beads monthly with pure sandalwood oil.</p>
        </div>
      </div>
      <form id="customDescForm" class="modal-form" style="display:none; margin-top:14px;">
        <textarea id="customDescInput" rows="3" placeholder="Write custom description, special notes, or care instructions for this product..."></textarea>
        <div style="display:flex; gap:10px;">
          <button type="submit" class="btn-saffron-sm">Save Description</button>
          <button type="button" class="btn-ghost-sm" onclick="toggleCustomDescEditor()">Cancel</button>
        </div>
      </form>
    </div>
  `;
  renderCustomDescContent();
}

function renderCustomDescContent() {
  const box = document.getElementById('pdpFullDescContent');
  if (!box) return;
  const savedKey = `satvikurja_desc_${product.id}`;
  const customText = window.CATALOG ? null : localStorage.getItem(savedKey);
  const adminMap = JSON.parse(window.siteStore('satvikurja_admin_pdp_custom') || '{}');
  const ac = adminMap[product.id] || {};
  const finalDesc = customText || ac.desc || `${product.desc}${product.origin && product.planet ? ` Sourced directly from ${product.origin}, this sacred treasure resonates with ${product.planet} energy.` : product.origin ? ` Sourced directly from ${product.origin}.` : product.planet ? ` This sacred treasure resonates with ${product.planet} energy.` : ''} Ideal for daily spiritual practice, meditation, and removing planetary obstacles.`;
  const careText = ac.careRules || 'Remove before bathing with chemical soaps or swimming. Wipe gently with a clean soft cloth and apply a drop of pure sandalwood/sesame oil once a month to keep natural beads nourished.';
  const bannerHtml = (ac.descBannerTitle || ac.descBannerImg) ? `
    <div style="margin-top:16px; border-radius:12px; overflow:hidden; border:1px solid #F4DB18; background:#181818; color:#FFFFFF; display:flex; align-items:center; gap:16px; flex-wrap:wrap; padding:14px 18px;">
      ${ac.descBannerImg ? `<img src="${ac.descBannerImg}" alt="Banner" style="width:110px; height:74px; object-fit:cover; border-radius:8px;" />` : ''}
      <div><strong style="color:#F4DB18; font-size:1rem;">${ac.descBannerTitle || 'Special Kashi Sanctum Offer'}</strong></div>
    </div>
  ` : '';

  box.innerHTML = `
    <p>${finalDesc}</p>
    ${ac.whoWear ? `<p style="margin-top:8px;"><strong>Ideal For:</strong> ${ac.whoWear}</p>` : ''}
    <p style="margin-top:8px;"><strong>Care Instructions:</strong> ${careText}</p>
    ${bannerHtml}
  `;
}

window.toggleCustomDescEditor = function () {
  const form = document.getElementById('customDescForm');
  if (!form) return;
  const isHidden = form.style.display === 'none';
  form.style.display = isHidden ? 'flex' : 'none';
  if (isHidden) {
    const saved = localStorage.getItem(`satvikurja_desc_${product.id}`) || '';
    document.getElementById('customDescInput').value = saved;
    form.onsubmit = (e) => {
      e.preventDefault();
      localStorage.setItem(`satvikurja_desc_${product.id}`, document.getElementById('customDescInput').value.trim());
      form.style.display = 'none';
      renderCustomDescContent();
      showToast('✓ Product description updated!');
    };
  }
};

window.openWaRequestModal = function () {
  document.getElementById('modalBody').innerHTML = `
    <span class="section-kicker">WHATSAPP LIVE VIDEO &amp; PHOTO</span>
    <h2 style="margin-bottom:8px;">Get Real Photos/Videos of ${product.name}</h2>
    <p style="color:#5A5A5A; font-size:0.88rem;">Enter your WhatsApp number to receive unedited 360° video &amp; X-ray report of your exact piece before dispatch.</p>
    <form class="modal-form" id="waRequestForm">
      <input type="tel" placeholder="Enter 10-digit WhatsApp Number" required />
      <button type="submit" class="btn-saffron full-width">Send Photos on WhatsApp</button>
    </form>
  `;
  document.getElementById('modalBackdrop').classList.add('open');
  document.getElementById('waRequestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('button');
    button.disabled = true;
    const problem = await sendLead('photos', { phone: form.querySelector('input').value.trim(), product: product.name });
    button.disabled = false;
    if (problem) return showToast(problem);
    document.getElementById('modalBackdrop').classList.remove('open');
    showToast('✓ Live photos & video request sent to Kashi desk!');
  });
};

window.openExpertChat = function () {
  const box = document.getElementById('sevakBox');
  if (box) box.classList.add('open');
};

window.checkPdpPincode = function () {
  const pin = (document.getElementById('pdpPincode').value || '').trim();
  const msg = document.getElementById('pdpPincodeMsg');
  if (pin.length !== 6 || isNaN(pin)) {
    msg.style.color = '#F4DB18';
    msg.textContent = 'Please enter a valid 6-digit Indian pincode.';
    return;
  }
  msg.style.color = '#1B7A43';
  msg.textContent = `✓ Deliverable to ${pin} in 2–4 Days • Free Kashi Energization`;
};

// Render Reels inside Product Page
function renderPdpReels() {
  document.getElementById('pdpReels').innerHTML = `
    <div class="section-header">
      <span class="section-kicker">वीडियो और रील्स &bull; WATCH BEFORE YOU WEAR</span>
      <h2 class="section-title">Product Reels &amp; Lab Proof Stories</h2>
    </div>
    <div class="reels-grid">
      ${REELS.map(
        (r) => `
        <article class="reel-card" onclick="openReelModal('${r.id}')">
          <img src="${r.thumb}" alt="${r.title}" class="reel-thumb" />
          <div class="reel-overlay">
            <span class="reel-tag">${r.tag}</span>
            <div class="reel-play-btn">&#9654;</div>
            <div class="reel-meta">
              <h4>${r.title}</h4>
              <span>${[r.views && `${r.views} views`, r.duration].filter(Boolean).join(' &bull; ')}</span>
            </div>
          </div>
        </article>
      `
      ).join('')}
    </div>
  `;
}

// Reviews. With the API the list and the form are real; without it the page
// shows the labelled samples only.
const reviews = { list: [], next: null, count: 0, average: null, busy: false };
const reviewsUrl = () => `/api/v1/products/${encodeURIComponent(product.id)}/reviews`;
const INDIA_DATE = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' });
const starText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const countText = (n) => `${n} review${n === 1 ? '' : 's'}`;
// Review text comes from strangers, so it only ever goes in as textContent.
function node(tag, className, text) {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text != null) made.textContent = text;
  return made;
}
// The token of a tracking link, when it was followed to review this product.
function reviewToken() {
  const found = location.hash.match(/^#review=([0-9a-f-]{36})$/i);
  return found && product.id === productId ? found[1] : '';
}

function renderSampleReviews() {
  document.getElementById('pdpReviews').innerHTML = `
    <div class="section-header">
      <span class="section-kicker">भक्तों के अनुभव &bull; DEVOTEE FEEDBACK &amp; REVIEWS</span>
      <h2 class="section-title">Sample Reviews (preview)</h2>
    </div>

    <div class="reviews-layout">
      <div class="reviews-summary-card">
        ${product.rating ? `<div class="big-rating">${product.rating}<span>/5</span></div>
        <div class="stars-row">★★★★★</div>` : ''}
        <p>These are sample reviews for this preview. Real customer reviews will appear here after launch.</p>
      </div>

      <div class="reviews-list">
        ${DEFAULT_REVIEWS
          .map(
            (r) => `
          <article class="review-card">
            <div class="review-top">
              <div>
                <strong>${r.author}</strong>
                <span class="review-city">${r.city} &bull; Sample review</span>
              </div>
              <span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            <h4>${r.title}</h4>
            <p>${r.comment}</p>
            <span class="review-date">${r.date}</span>
          </article>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function setRatingPill(text) {
  document.querySelectorAll('.pdp-rating-pill').forEach((pill) => { pill.textContent = text; });
}

function renderPdpReviews() {
  if (!product) return;
  if (!window.CATALOG) return renderSampleReviews();
  const section = document.getElementById('pdpReviews');
  section.innerHTML = `
    <div class="section-header">
      <span class="section-kicker">भक्तों के अनुभव &bull; DEVOTEE FEEDBACK &amp; REVIEWS</span>
      <h2 class="section-title">Devotee Reviews</h2>
    </div>

    <div class="reviews-layout">
      <div class="reviews-summary-card">
        <div id="reviewSummary" data-kx-ui><p>Loading reviews…</p></div>
        <hr class="divider-gold" />
        <h4>Share Your Experience / Feedback</h4>
        <p id="revVerified" hidden>✓ Your review will be marked as <strong>Verified buyer</strong>.</p>
        <form id="reviewForm" class="modal-form">
          <input type="text" name="author" placeholder="Your Name" aria-label="Your name" maxlength="60" required />
          <input type="text" name="city" placeholder="City (optional)" aria-label="City" maxlength="60" />
          <select name="rating" aria-label="Rating">
            <option value="5">★★★★★ (5/5 - Divine Experience)</option>
            <option value="4">★★★★☆ (4/5 - Very Good)</option>
            <option value="3">★★★☆☆ (3/5 - Good)</option>
            <option value="2">★★☆☆☆ (2/5 - Fair)</option>
            <option value="1">★☆☆☆☆ (1/5 - Poor)</option>
          </select>
          <input type="text" name="title" placeholder="Review Headline" aria-label="Review headline" maxlength="120" required />
          <textarea name="body" rows="3" placeholder="Tell others about quality, packaging & spiritual experience..." aria-label="Your review" maxlength="2000" required></textarea>
          <div aria-hidden="true" style="position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden;">
            <label>Website <input type="text" name="website" autocomplete="off" tabindex="-1" /></label>
          </div>
          <p id="revError" role="alert" style="color:#B3261E;"></p>
          <button type="submit" class="btn-saffron-sm">Submit Review</button>
        </form>
      </div>

      <div>
        <div class="reviews-list" id="reviewList" data-kx-ui></div>
        <button type="button" class="btn-outline-maroon" id="reviewMore" style="margin-top:16px;" hidden></button>
      </div>
    </div>
  `;
  document.getElementById('reviewForm').addEventListener('submit', submitReview);
  document.getElementById('reviewMore').addEventListener('click', loadReviews);
  loadReviews();
  showReviewToken();
}

function reviewCard(r) {
  const card = node('article', 'review-card');
  const top = node('div', 'review-top'), who = node('div');
  who.append(node('strong', '', r.author), node('span', 'review-city', [r.city, r.verified && '✓ Verified buyer'].filter(Boolean).join(' • ')));
  const stars = node('span', 'review-stars', starText(r.rating));
  stars.setAttribute('aria-label', `${r.rating} out of 5`);
  top.append(who, stars);
  const body = node('p', '', r.body);
  body.style.whiteSpace = 'pre-line';
  body.style.overflowWrap = 'anywhere';
  card.append(top, node('h4', '', r.title), body, node('span', 'review-date', INDIA_DATE.format(new Date(r.date))));
  return card;
}

function renderReviewSummary() {
  const box = document.getElementById('reviewSummary');
  if (!reviews.count) {
    box.replaceChildren(node('p', '', 'No reviews yet. Be the first to write one.'));
    return setRatingPill('No reviews yet');
  }
  const big = node('div', 'big-rating', reviews.average.toFixed(1));
  big.append(node('span', '', '/5'));
  box.replaceChildren(big, node('div', 'stars-row', starText(Math.round(reviews.average))), node('p', '', countText(reviews.count)));
  setRatingPill(`★ ${reviews.average.toFixed(1)} (${countText(reviews.count)})`);
}

// The first call loads the newest page, later ones the page after it.
async function loadReviews() {
  if (reviews.busy) return;
  reviews.busy = true;
  const more = document.getElementById('reviewMore');
  more.disabled = true;
  try {
    const r = await fetch(reviews.next ? `${reviewsUrl()}?before=${reviews.next}` : reviewsUrl());
    if (!r.ok) throw new Error('reviews');
    const data = await r.json();
    reviews.list.push(...data.reviews);
    Object.assign(reviews, { next: data.next, count: data.count, average: data.average });
    renderReviewSummary();
    document.getElementById('reviewList').append(...data.reviews.map(reviewCard));
    more.textContent = 'Load more';
    more.hidden = !data.next;
  } catch (e) {
    if (!reviews.list.length) {
      document.getElementById('reviewSummary').replaceChildren(node('p', '', 'Reviews could not be loaded.'));
      setRatingPill('Reviews could not be loaded');
    } else {
      showToast('More reviews could not be loaded.');
    }
    more.textContent = 'Try again';
    more.hidden = false;
  } finally {
    reviews.busy = false;
    more.disabled = false;
  }
}

async function submitReview(e) {
  e.preventDefault();
  const form = e.target, button = form.querySelector('button'), error = document.getElementById('revError');
  const fields = Object.fromEntries(new FormData(form));
  const token = reviewToken();
  button.disabled = true;
  error.textContent = '';
  try {
    const r = await fetch(reviewsUrl(), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, rating: Number(fields.rating), ...(token && { order_token: token }) })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) throw new Error(data.error || '');
    const thanks = node('p', '', 'धन्यवाद! Thank you. Your review will appear here after approval.');
    thanks.setAttribute('role', 'status');
    document.getElementById('revVerified').hidden = true;
    form.replaceWith(thanks);
  } catch (problem) {
    // What was typed stays in the form.
    error.textContent = (problem.name === 'Error' && problem.message) || 'Your review could not be sent. Please try again.';
    button.disabled = false;
  }
}

// Followed from the tracking page: say so and bring the form into view.
function showReviewToken() {
  const note = document.getElementById('revVerified');
  const form = document.getElementById('reviewForm');
  if (!note || !form) return;
  note.hidden = !reviewToken();
  if (note.hidden) return;
  const scroll = () => setTimeout(() => note.scrollIntoView({ block: 'center' }), 100);
  if (document.readyState === 'complete') scroll();
  else window.addEventListener('load', scroll, { once: true });
}
window.addEventListener('hashchange', showReviewToken);

// Related Products
function renderRelated() {
  const related = PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4);
  document.getElementById('pdpRelated').innerHTML = `
    <div class="section-header">
      <span class="section-kicker">संबंधित रत्न एवं रुद्राक्ष &bull; YOU MAY ALSO LIKE</span>
      <h2 class="section-title">Related Sacred Treasures</h2>
    </div>
    <div class="product-grid">
      ${related
        .map(
          (p) => `
        <article class="product-card">
          <a href="product.html?id=${p.id}" class="product-media">
            <img src="${p.image}" alt="${p.name}" loading="lazy" />
            <span class="product-badge">${p.badge}</span>
            <span class="product-planet">${p.planet}</span>
          </a>
          <div class="product-body">
            <span class="product-origin">${p.origin}</span>
            <a href="product.html?id=${p.id}"><h3 class="product-title">${p.name}</h3></a>
            <p class="product-desc">${p.desc}</p>
            <div class="product-price-row">
              <span class="product-price">${formatINR(p.price)}</span>
              <span class="product-mrp">${formatINR(p.mrp)}</span>
            </div>
            <div class="product-actions">
              <button class="btn-add-cart" onclick="buyNowRelated('${p.id}')">Buy Now</button>
              <a class="btn-quick-view" href="product.html?id=${p.id}">View</a>
            </div>
          </div>
        </article>
      `
        )
        .join('')}
    </div>
  `;
}

// Cart & Reel Modal Helpers
function saveCart() {
  localStorage.setItem('satvikurja_cart', JSON.stringify(cart));
}

function renderCart() {
  const countEl = document.getElementById('cartCount');
  const itemsEl = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  countEl.textContent = cart.reduce((s, c) => s + c.qty, 0);

  if (!cart.length) {
    itemsEl.innerHTML = `<div class="cart-empty"><p style="font-size:2rem;">ॐ</p><h4>Your Sacred Bag is Empty</h4></div>`;
    totalEl.textContent = '₹0';
    return;
  }

  let total = 0;
  itemsEl.innerHTML = cart
    .map((entry, line) => {
      const prod = PRODUCTS.find((p) => p.id === entry.id);
      if (!prod) return '';
      total += prod.price * entry.qty;
      return `
        <div class="cart-item">
          <img src="${prod.image}" alt="${prod.name}" />
          <div>
            <h4>${prod.name}</h4>
            ${entry.variant ? `<small>${entry.variant}</small>` : ''}
            <div class="cart-item-price">${formatINR(prod.price)}</div>
            <div class="qty-controls">
              <button class="qty-btn" onclick="updateCartQty(${line}, -1)">-</button>
              <span>${entry.qty}</span>
              <button class="qty-btn" onclick="updateCartQty(${line}, 1)">+</button>
            </div>
          </div>
          <button class="remove-item" onclick="removeCartItem(${line})">Remove</button>
        </div>
      `;
    })
    .join('');
  totalEl.textContent = formatINR(total);
}

window.addPdpToCart = function () {
  const options = product.variants || [];
  const variant = options[selectedVariantIndex] || '';
  const existing = cart.find((c) => c.id === product.id && (c.variant || options[0] || '') === variant);
  if (existing) existing.qty += qty;
  else cart.push({ id: product.id, qty, variant });
  saveCart();
  renderCart();
  showToast(`Added ${qty} × "${product.name}" to your Sacred Bag`);
};

window.buyNowPdp = function () {
  addPdpToCart();
  openCart();
};

window.buyNowRelated = function (id) {
  quickAdd(id);
  openCart();
};
window.quickAdd = function (id) {
  const existing = cart.find((c) => c.id === id);
  if (existing) existing.qty += 1;
  else cart.push({ id, qty: 1 });
  saveCart();
  renderCart();
  showToast('Added to your Sacred Bag');
};

window.updateCartQty = function (line, delta) {
  const item = cart[line];
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart.splice(line, 1);
  saveCart();
  renderCart();
};

window.removeCartItem = function (line) {
  cart.splice(line, 1);
  saveCart();
  renderCart();
};

function openCart() {
  document.getElementById('cartDrawer').classList.add('open');
  document.getElementById('cartBackdrop').classList.add('open');
}

function closeCart() {
  document.getElementById('cartDrawer').classList.remove('open');
  document.getElementById('cartBackdrop').classList.remove('open');
}

window.openLabCertModal = function () {
  const modalBody = document.getElementById('modalBody');
  const adminMap = JSON.parse(window.siteStore('satvikurja_admin_pdp_custom') || '{}');
  const ac = adminMap[product.id] || {};
  const certNo = ac.certNo || `IGL-KASHI-2026-${product.id.slice(0, 4).toUpperCase()}89`;
  modalBody.innerHTML = `
    <div class="cert-frame">
      <div class="cert-header">
        <span class="section-kicker">SATVIK URJA &times; IGL GEMOLOGICAL LAB</span>
        <h2 style="color:#1C1C1C;">Certificate of Authenticity &amp; Prana Pratishtha</h2>
      </div>
      ${ac.certImage ? `<img src="${ac.certImage}" alt="Uploaded Lab Certificate" style="max-height:260px; margin:0 auto 14px; border-radius:8px; border:1px solid #F4DB18;" />` : ''}
      <table class="cert-table">
        <tr><td><strong>Certificate No.</strong></td><td>${certNo}</td></tr>
        <tr><td><strong>Sacred Item</strong></td><td>${product.name}</td></tr>
        ${product.origin ? `<tr><td><strong>Origin &amp; Grade</strong></td><td>${product.origin}</td></tr>` : ''}
        ${product.planet ? `<tr><td><strong>Ruling Planet</strong></td><td>${product.planet}</td></tr>` : ''}
        <tr><td><strong>Testing Method</strong></td><td>X-Ray Compartment &amp; Refractive Index Verified (100% Natural)</td></tr>
        <tr><td><strong>Vedic Energization</strong></td><td>Kashi Rudrabhishekam${product.mantra ? ` &amp; 108x ${product.mantra}` : ''}</td></tr>
      </table>
      <span class="cert-seal">✓ ISO 9001:2015 VERIFIED &amp; KASHI SIDDHA</span>
    </div>
  `;
  document.getElementById('modalBackdrop').classList.add('open');
};

window.openReelModal = function (reelId) {
  const reel = REELS.find((r) => r.id === reelId);
  if (!reel) return;
  const linked = PRODUCTS.find((p) => p.id === reel.productId);
  const modalBody = document.getElementById('modalBody');
  modalBody.innerHTML = `
    <div class="reel-player-modal">
      <div class="reel-stage">
        <img src="${reel.thumb}" alt="${reel.title}" class="reel-stage-img" />
        <div class="reel-stage-badge">▶ PLAYING REEL${reel.duration ? ` &bull; ${reel.duration}` : ''}</div>
      </div>
      <div>
        <span class="section-kicker">${[reel.tag, reel.views && `${reel.views} Views`].filter(Boolean).join(' &bull; ')}</span>
        <h2 style="margin-bottom:10px;">${reel.title}</h2>
        <p style="color:#5A5A5A; margin-bottom:18px;">${reel.summary}</p>
        ${
          linked
            ? `<div class="reel-linked-product">
                 <img src="${linked.image}" alt="${linked.name}" />
                 <div>
                   <strong>${linked.name}</strong>
                   <div>${formatINR(linked.price)}</div>
                 </div>
                 <button class="btn-saffron-sm" onclick="document.getElementById('modalBackdrop').classList.remove('open'); buyNowRelated('${linked.id}');">Buy Now</button>
                 <a href="product.html?id=${linked.id}" class="btn-quick-view" style="padding:8px 10px;">View</a>
               </div>`
            : ''
        }
      </div>
    </div>
  `;
  document.getElementById('modalBackdrop').classList.add('open');
};

document.getElementById('cartTriggerBtn').addEventListener('click', openCart);
document.getElementById('closeCartBtn').addEventListener('click', closeCart);
document.getElementById('cartBackdrop').addEventListener('click', closeCart);
document.getElementById('closeModalBtn').addEventListener('click', () => {
  document.getElementById('modalBackdrop').classList.remove('open');
});
document.getElementById('modalBackdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modalBackdrop') document.getElementById('modalBackdrop').classList.remove('open');
});
// Init
renderPdpHero();
renderPdpDiscussion();
renderPdpReviews();
renderRelated();
renderCart();

// Interactive Gallery Arrows + Mouse-Over Zoom
(function initPdpGalleryControls() {
  const wrap = document.getElementById('pdpMainImgWrap');
  const mainImg = document.getElementById('pdpMainImg');
  const prevBtn = document.getElementById('pdpPrevImgBtn');
  const nextBtn = document.getElementById('pdpNextImgBtn');
  const thumbsTrack = document.getElementById('pdpThumbsTrack');
  if (!wrap || !mainImg || !product) return;

  const imgs = product.gallery && product.gallery.length ? product.gallery : [product.image];
  let idx = 0;

  function goTo(newIdx) {
    idx = (newIdx + imgs.length) % imgs.length;
    mainImg.src = imgs[idx];
    if (thumbsTrack) {
      const btns = thumbsTrack.querySelectorAll('.pdp-thumb');
      btns.forEach((b, i) => {
        b.classList.toggle('active', i === idx);
        if (i === idx) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      });
    }
  }

  if (imgs.length <= 1) {
    if (prevBtn) prevBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';
  } else {
    if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); goTo(idx - 1); });
    if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); goTo(idx + 1); });
  }

  // Smooth Mouse-Over Zoom (Desktop)
  wrap.addEventListener('mousemove', (e) => {
    if (window.innerWidth <= 768) return;
    const rect = wrap.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    mainImg.style.transformOrigin = `${x}% ${y}%`;
    mainImg.style.transform = 'scale(1.65)';
  });
  wrap.addEventListener('mouseleave', () => {
    mainImg.style.transformOrigin = 'center center';
    mainImg.style.transform = 'scale(1)';
  });
})();
