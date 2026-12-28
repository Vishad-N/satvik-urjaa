// "Choose Your Spiritual Intention" on the home page, and the collections it opens on category.html?for=<key>.
// Intentions list product ids by hand. Stones and planets are matched from each product's own name and
// planet, so a product added in the admin panel joins them by itself.

const SHOP_BY = [
  {
    key: 'intention', hi: 'संकल्प', en: 'Intention',
    choices: [
      { key: 'wealth', hi: 'धन-योग', en: 'Wealth & Business Growth', ids: ['pyrite-dhan-bracelet', 'sat-mukhi-rudraksha', 'meru-shri-yantra', 'tiger-eye-rudraksha-bracelet'] },
      { key: 'career', hi: 'करियर व पढ़ाई', en: 'Education & Career', ids: ['char-mukhi-rudraksha', 'ek-mukhi-rudraksha', 'ceylon-pukhraj', 'neelam-blue-sapphire'] },
      { key: 'peace', hi: 'मानसिक शांति', en: 'Peace of Mind', ids: ['sphatik-mala', 'panch-mukhi-nepal-mala', 'gauri-shankar-rudraksha'] },
      { key: 'protection', hi: 'रक्षा व शनि शांति', en: 'Protection & Shani Shanti', ids: ['karungali-malai', 'neelam-blue-sapphire', 'sat-mukhi-rudraksha'] },
      { key: 'courage', hi: 'साहस', en: 'Courage & Confidence', ids: ['tiger-eye-rudraksha-bracelet', 'karungali-malai', 'ek-mukhi-rudraksha'] },
      { key: 'family', hi: 'सुख-शांति', en: 'Marriage & Family Bliss', ids: ['gauri-shankar-rudraksha', 'ceylon-pukhraj', 'navratna-luxury-bracelet'] },
      { key: 'vastu', hi: 'वास्तु शुद्धि', en: 'Vastu & Home Temple', ids: ['meru-shri-yantra', 'kashi-puja-box'] },
    ],
  },
  {
    key: 'stone', hi: 'रत्न', en: 'Bead & Stone',
    choices: [
      { key: 'rudraksha', hi: 'रुद्राक्ष', en: 'Rudraksha', name: /rudraksha/i, bead: '#8A4B2A' },
      { key: 'karungali', hi: 'करुंगली', en: 'Karungali', name: /karungali/i, bead: '#3A2F2B' },
      { key: 'pyrite', hi: 'पाइराइट', en: 'Pyrite', name: /pyrite/i, bead: '#C9A53A' },
      { key: 'tiger-eye', hi: 'टाइगर आई', en: 'Tiger Eye', name: /tiger eye/i, bead: '#A8641B' },
      { key: 'sphatik', hi: 'स्फटिक', en: 'Sphatik', name: /sphatik/i, bead: '#C5D3DE' },
      { key: 'pukhraj', hi: 'पुखराज', en: 'Yellow Sapphire', name: /pukhraj/i, bead: '#E8B818' },
      { key: 'neelam', hi: 'नीलम', en: 'Blue Sapphire', name: /neelam/i, bead: '#2A49A8' },
      { key: 'navratna', hi: 'नवरत्न', en: 'Navratna', name: /navratna/i, bead: '#A3283F' },
    ],
  },
  {
    key: 'planet', hi: 'ग्रह', en: 'Planet',
    choices: [
      { key: 'sun', hi: 'सूर्य', en: 'Surya (Sun)', planet: 'Surya', bead: '#E0701B' },
      { key: 'moon', hi: 'चंद्र', en: 'Chandra (Moon)', planet: 'Chandra', bead: '#CDD2D8' },
      { key: 'mars', hi: 'मंगल', en: 'Mangal (Mars)', planet: 'Mangal', bead: '#B5342A' },
      { key: 'mercury', hi: 'बुध', en: 'Budh (Mercury)', planet: 'Budh', bead: '#2F8A57' },
      { key: 'jupiter', hi: 'गुरु', en: 'Guru (Jupiter)', planet: 'Guru', bead: '#E2AE1C' },
      { key: 'venus', hi: 'शुक्र', en: 'Shukra (Venus)', planet: 'Shukra', bead: '#DDB7BE' },
      { key: 'saturn', hi: 'शनि', en: 'Shani (Saturn)', planet: 'Shani', bead: '#31437F' },
      { key: 'rahu', hi: 'राहु', en: 'Rahu', planet: 'Rahu', bead: '#5C5F66' },
      { key: 'ketu', hi: 'केतु', en: 'Ketu', planet: 'Ketu', bead: '#8C7A5E' },
    ],
  },
];

function shopByProducts(choice) {
  const all = window.PRODUCTS || [];
  if (choice.ids) return choice.ids.map((id) => all.find((p) => p.id === id)).filter(Boolean);
  if (choice.name) return all.filter((p) => choice.name.test(p.name));
  // a piece for all nine planets suits each of them, after the ones made for it
  return [...all.filter((p) => p.planet.includes(choice.planet)), ...all.filter((p) => /all 9/i.test(p.planet))];
}

const shopByChoice = (key) => SHOP_BY.flatMap((way) => way.choices).find((c) => c.key === key);

(() => {
  const root = document.getElementById('seek');
  if (!root) return;
  const ways = root.querySelector('.seek-ways');
  const mala = root.querySelector('.seek-mala');
  const stage = root.querySelector('.seek-stage');
  const guru = root.querySelector('.seek-guru');
  const chosen = {}; // the last choice of each way, so going back finds it again
  let way;
  let shown;

  const place = () => {
    const bead = mala.querySelector('[aria-selected="true"] .seek-bead');
    if (!bead) return;
    const a = bead.getBoundingClientRect();
    const b = mala.getBoundingClientRect();
    const x = a.left - b.left + mala.scrollLeft + a.width / 2;
    const y = a.top - b.top + mala.scrollTop + a.height / 2;
    guru.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  };

  function show(choice, animate) {
    chosen[way.key] = choice.key;
    mala.querySelectorAll('[role="tab"]').forEach((tab) => {
      const on = tab.dataset.key === choice.key;
      tab.setAttribute('aria-selected', on);
      tab.tabIndex = on ? 0 : -1;
      if (on) {
        stage.setAttribute('aria-labelledby', tab.id);
        // on a phone the thread scrolls sideways; never move the page itself
        if (mala.scrollWidth > mala.clientWidth) {
          mala.scrollTo({ left: tab.offsetLeft - (mala.clientWidth - tab.offsetWidth) / 2, behavior: animate ? 'smooth' : 'instant' });
        }
      }
    });
    guru.classList.toggle('is-still', !animate);
    place();

    const [lead, ...others] = shopByProducts(choice);
    const total = others.length + (lead ? 1 : 0);
    if (!lead) {
      stage.innerHTML = `<div class="seek-none"><h3>Nothing here right now</h3><p>Tell us what you are looking for and we will help you find it.</p><a href="contact.html">Contact us</a></div>`;
      return;
    }
    const sameLead = shown === lead.id;
    shown = lead.id;
    stage.innerHTML = `
      <a class="seek-photo" href="product.html?id=${lead.id}" tabindex="-1" aria-hidden="true"><img src="${cardPhoto(lead)}" alt="" /></a>
      <div class="seek-detail">
        <p class="seek-for">${choice.hi}</p>
        <h3><a href="product.html?id=${lead.id}">${lead.name}</a></h3>
        <p class="seek-desc">${lead.desc}</p>
        <div class="seek-buy">
          <strong>${formatINR(lead.price)}</strong>
          <button type="button" class="btn-add-cart" onclick="addToCart('${lead.id}')" aria-label="Add ${lead.name} to cart">Add to Cart</button>
        </div>
        ${others.length ? `
        <ul class="seek-others">${others.slice(0, 2).map((p) => `
          <li><a href="product.html?id=${p.id}"><img src="${cardPhoto(p)}" alt="" /><span>${p.name}</span><b>${formatINR(p.price)}</b></a></li>`).join('')}
        </ul>
        <a class="seek-all" href="category.html?for=${choice.key}">Compare all ${total}</a>` : ''}
      </div>`;
    stage.classList.remove('is-new');
    if (animate) {
      void stage.offsetWidth; // restart the reveal
      stage.classList.toggle('is-same-photo', sameLead);
      stage.classList.add('is-new');
    }
  }

  function setWay(next, animate) {
    way = next;
    ways.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.way === way.key));
    mala.querySelectorAll('[role="tab"]').forEach((t) => t.remove());
    guru.insertAdjacentHTML('beforebegin', way.choices.map((c, i) => `
      <button type="button" role="tab" id="seek-${c.key}" data-key="${c.key}" aria-controls="seekStage" style="--i:${i}${c.bead ? `;--bead:${c.bead}` : ''}">
        <span class="seek-bead" aria-hidden="true"></span><span class="seek-name"><b>${c.en}</b><i>${c.hi}</i></span>
      </button>`).join(''));
    mala.setAttribute('aria-label', `Choose by ${way.en.toLowerCase()}`);
    mala.classList.remove('is-strung');
    if (animate) { void mala.offsetWidth; mala.classList.add('is-strung'); }
    show(way.choices.find((c) => c.key === chosen[way.key]) || way.choices[0], animate);
  }

  ways.innerHTML = SHOP_BY.map((w) => `<button type="button" data-way="${w.key}"><i>${w.hi}</i> ${w.en}</button>`).join('');
  // event.detail is 0 for a key press: those change at once, without motion
  ways.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.way !== way.key) setWay(SHOP_BY.find((w) => w.key === b.dataset.way), e.detail > 0);
  });
  mala.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab && tab.getAttribute('aria-selected') !== 'true') show(way.choices.find((c) => c.key === tab.dataset.key), e.detail > 0);
  });
  mala.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const n = way.choices.length;
    const at = way.choices.findIndex((c) => c.key === chosen[way.key]);
    const to = step ? (at + step + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    show(way.choices[to], false);
    mala.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
  });

  setWay(SHOP_BY[0], false);
  new ResizeObserver(() => { guru.classList.add('is-still'); place(); }).observe(mala);
})();
