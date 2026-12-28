/* ==========================================================
   SATVIK URJA — Shared Sacred Catalog & Reels/Videos Data
   ========================================================== */

// Several products share one photo. These have their own crop of it in assets/cards;
// a product whose photo has since been changed shows the new photo instead.
const CARD_CROPS = {
  'tiger-eye-rudraksha-bracelet': 'assets/mala-bracelet.jpg',
  'pyrite-dhan-bracelet': 'assets/pyrite-bracelet.jpg',
  'navratna-luxury-bracelet': 'assets/pyrite-bracelet.jpg',
  'ceylon-pukhraj': 'assets/pukhraj-neelam.jpg',
  'neelam-blue-sapphire': 'assets/pukhraj-neelam.jpg',
  'sat-mukhi-rudraksha': 'assets/hero-rudraksha.jpg',
  'char-mukhi-rudraksha': 'assets/hero-rudraksha.jpg',
  'gauri-shankar-rudraksha': 'assets/hero-rudraksha.jpg',
  'kashi-puja-box': 'assets/hero-rudraksha.jpg',
};

const cardPhoto = (p) => CARD_CROPS[p.id] === p.image ? `assets/cards/${p.id}.jpg` : p.image;

window.PRODUCTS = (window.CATALOG && window.CATALOG.products) || [
  {
    id: 'ek-mukhi-rudraksha',
    name: 'Siddha 1-Mukhi Kaju Rudraksha',
    category: 'rudraksha',
    origin: 'Rameswaram • Lab Certified',
    planet: 'Surya (Sun)',
    rating: 4.9,
    reviewsCount: 142,
    price: 7499,
    mrp: 9500,
    badge: 'Rare • Energized',
    image: 'assets/hero-rudraksha.jpg',
    gallery: ['assets/hero-rudraksha.jpg', 'assets/mala-bracelet.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Sacred crescent-shaped Ek-Mukhi bead set in 925 silver capping for supreme leadership, clarity & Shiva consciousness.',
    mantra: 'ॐ ह्रीं नमः',
    vidhi: 'Wear on Monday morning after bathing, facing East. Chant "ॐ ह्रीं नमः" 108 times while offering Bilva leaves.',
    benefits: [
      'Awakens supreme leadership, sharp focus, and royal authority (Surya Kripa).',
      'Helps dissolve chronic anxiety, ego conflicts, and spiritual stagnation.',
      'Individually X-ray tested and sealed with an ISO-certified lab report.'
    ],
    variants: ['925 Silver Cap + Red Silk Thread', '925 Silver Cap + Silver Chain', '22K Gold Plated Cap + Silk Thread']
  },
  {
    id: 'panch-mukhi-nepal-mala',
    name: '5-Mukhi Nepal Rudraksha Japa Mala',
    category: 'mala',
    origin: 'Nepal Origin • 108+1 Beads',
    planet: 'Guru (Jupiter)',
    rating: 4.9,
    reviewsCount: 418,
    price: 2499,
    mrp: 3499,
    badge: 'Best Seller',
    image: 'assets/mala-bracelet.jpg',
    gallery: ['assets/mala-bracelet.jpg', 'assets/hero-rudraksha.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Hand-knotted 7mm authentic Nepal Rudraksha mala with antique gold-plated caps and sacred saffron tassel.',
    mantra: 'ॐ नमः शिवाय',
    vidhi: 'Use for daily Japa meditation or wear around the neck on Thursday/Monday after chanting "ॐ नमः शिवाय" 108 times.',
    benefits: [
      'Calms blood pressure, stress, and brings deep meditative peace.',
      'Strengthens Guru (Jupiter) for wisdom, learning, and family harmony.',
      '108+1 Sumero bead hand-knotted with traditional saffron resham thread.'
    ],
    variants: ['7mm Standard (108 Beads)', '8mm Bold Temple Cut', '6mm Delicate Daily Wear']
  },
  {
    id: 'karungali-malai',
    name: 'Original Karungali (Ebony) Malai',
    category: 'mala',
    origin: 'Tamil Nadu • Unpolished',
    planet: 'Mangal (Mars)',
    rating: 4.8,
    reviewsCount: 289,
    price: 1899,
    mrp: 2599,
    badge: 'Vedic Protection',
    image: 'assets/karungali-mala.jpg',
    gallery: ['assets/karungali-mala.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Authentic black ebony wood mala revered for removing negative energy, Nazar dosha, and boosting career stability.',
    mantra: 'ॐ अं अंगारकाय नमः',
    vidhi: 'Soak briefly in sesame oil on first Tuesday, wipe clean, and wear after chanting Hanuman Chalisa or Mangal Beej mantra.',
    benefits: [
      'Traditional Siddha shield against Drishti (evil eye) and workplace negativity.',
      'Balances Mangal (Mars) energy, boosting courage and decisive action.',
      '100% natural, unpolished heartwood with zero artificial dye.'
    ],
    variants: ['6mm 108 Beads', '8mm 108 Beads', '8mm Silver-Capped Edition']
  },
  {
    id: 'tiger-eye-rudraksha-bracelet',
    name: 'Tiger Eye & 5-Mukhi Power Bracelet',
    category: 'bracelet',
    origin: 'Handcrafted • Elasticated',
    planet: 'Surya & Rahu',
    rating: 4.8,
    reviewsCount: 315,
    price: 1499,
    mrp: 2100,
    badge: 'Daily Wear',
    image: 'assets/mala-bracelet.jpg',
    gallery: ['assets/mala-bracelet.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Natural golden Tiger Eye stones paired with Nepal Rudraksha beads for confidence, wealth attraction & focus.',
    mantra: 'ॐ घृणि सूर्याय नमः',
    vidhi: 'Wear on your right wrist on Sunday morning after washing with Gangajal or clean water.',
    benefits: [
      'Boosts self-confidence, decision-making, and financial intuition.',
      'Protects against Rahu confusion and sudden career setbacks.',
      'Stretch-fit luxury sizing suitable for all wrist sizes.'
    ],
    variants: ['Medium (6.5–7.5 in)', 'Large (7.5–8.5 in)', 'With 925 Silver Spacer Beads']
  },
  {
    id: 'navratna-luxury-bracelet',
    name: 'Royal Navratna Panchdhatu Bracelet',
    category: 'bracelet',
    origin: 'Jaipur Craft • IGL Certified',
    planet: 'All 9 Grahas',
    rating: 4.9,
    reviewsCount: 194,
    price: 4999,
    mrp: 6500,
    badge: '9-Planet Harmony',
    image: 'assets/pyrite-bracelet.jpg',
    gallery: ['assets/pyrite-bracelet.jpg', 'assets/yantra-gems.jpg'],
    desc: 'All nine auspicious Vedic gemstones set in auspicious Panchdhatu links to balance your entire Kundli.',
    mantra: 'ॐ नवग्रहाय नमः',
    vidhi: 'Wear on any auspicious morning (Shukla Paksha) after chanting "ॐ नवग्रहाय नमः" 27 times.',
    benefits: [
      'Harmonizes all 9 planets simultaneously without side-effects.',
      'Ideal for anyone unsure about individual gemstone compatibility.',
      'Hand-set natural Ruby, Pearl, Coral, Emerald, Yellow Sapphire, Diamond-cut Zircon, Blue Sapphire, Hessonite & Cat’s Eye.'
    ],
    variants: ['Panchdhatu Gold Finish', '925 Sterling Silver Finish']
  },
  {
    id: 'pyrite-dhan-bracelet',
    name: 'Raw Golden Pyrite Dhan-Yog Bracelet',
    category: 'bracelet',
    origin: 'Peru Origin • Energized',
    planet: 'Budh & Shukra',
    rating: 4.7,
    reviewsCount: 276,
    price: 1699,
    mrp: 2400,
    badge: 'Wealth Magnet',
    image: 'assets/pyrite-bracelet.jpg',
    gallery: ['assets/pyrite-bracelet.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Known as the Stone of Abundance, consecrated with Mahalakshmi Beej mantras for business growth.',
    mantra: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये',
    vidhi: 'Wear on Friday morning on your working (right) wrist while keeping a clear financial intention.',
    benefits: [
      'Attracts new business opportunities, cash-flow, and wealth retention.',
      'Blocks financial drain and boosts entrepreneurial clarity.',
      'Paired with a small Kashi energization certificate.'
    ],
    variants: ['8mm Faceted Pyrite', '10mm Bold Raw Pyrite']
  },
  {
    id: 'ceylon-pukhraj',
    name: 'Ceylon Yellow Sapphire (Pukhraj)',
    category: 'gemstone',
    origin: 'Sri Lanka • 5.25 Ratti',
    planet: 'Guru (Jupiter)',
    rating: 5.0,
    reviewsCount: 88,
    price: 28500,
    mrp: 35000,
    badge: 'Heirloom Grade',
    image: 'assets/pukhraj-neelam.jpg',
    gallery: ['assets/pukhraj-neelam.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Unheated, eye-clean golden Ceylon Pukhraj for wisdom, marriage harmony, and financial prosperity.',
    mantra: 'ॐ बृं बृहस्पतये नमः',
    vidhi: 'Wear on the right-hand index finger on Thursday morning during Shukla Paksha in gold or Panchdhatu.',
    benefits: [
      'Removes delays in marriage, higher education, and progeny.',
      'Bestows wisdom, righteous wealth, and Guru Brihaspati’s protection.',
      'Includes IGL / GTL origin & no-heat treatment lab certificate.'
    ],
    variants: ['Loose Gemstone (5.25 Ratti)', 'Set in Panchdhatu Ring', 'Set in 22K Gold Ring (Custom Size)']
  },
  {
    id: 'neelam-blue-sapphire',
    name: 'Natural Blue Sapphire (Neelam)',
    category: 'gemstone',
    origin: 'Ceylon • 4.50 Ratti',
    planet: 'Shani (Saturn)',
    rating: 4.9,
    reviewsCount: 64,
    price: 32900,
    mrp: 41000,
    badge: 'Shani Kripa',
    image: 'assets/pukhraj-neelam.jpg',
    gallery: ['assets/pukhraj-neelam.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Velvety royal-blue Neelam tested by senior gemologists for rapid Sade-Sati relief and career elevation.',
    mantra: 'ॐ शं शनैश्चराय नमः',
    vidhi: 'Wear on the right-hand middle finger on Saturday evening after a 3-day trial recommendation from our Jyotishi.',
    benefits: [
      'Delivers rapid breakthroughs in career, real estate, and legal matters.',
      'Pacifies harsh Shani Mahadasha, Dhaiya, and Sade-Sati.',
      '100% natural, unheated Ceylon sapphire with full lab dossier.'
    ],
    variants: ['Loose Gemstone (4.50 Ratti)', 'Set in 925 Silver Ring', 'Set in Panchdhatu Ring']
  },
  {
    id: 'meru-shri-yantra',
    name: '3D Meru Shri Yantra (Panchdhatu)',
    category: 'yantra',
    origin: 'Kashi Crafted • 24K Gold Finish',
    planet: 'Devi Mahalakshmi',
    rating: 4.9,
    reviewsCount: 207,
    price: 5999,
    mrp: 7800,
    badge: 'Vastu & Wealth',
    image: 'assets/yantra-gems.jpg',
    gallery: ['assets/yantra-gems.jpg', 'assets/hero-rudraksha.jpg'],
    desc: 'Precision-cast sacred geometry Meru Chakra consecrated on Purnima for home temple & office prosperity.',
    mantra: 'ॐ श्रीं ह्रीं क्लीं महालक्ष्म्यै नमः',
    vidhi: 'Place in the North-East (Ishan) corner of your home or office desk on Friday, facing East/North.',
    benefits: [
      'Corrects Vastu imbalances without structural changes.',
      'Attracts continuous abundance, peace, and Mahalakshmi’s grace.',
      'Heavy solid Panchdhatu core with micro-carved lotus base.'
    ],
    variants: ['3.5 Inch Temple Size (450g)', '5 Inch Royal Altar Size (900g)']
  },
  {
    id: 'sat-mukhi-rudraksha',
    name: '7-Mukhi Nepal Mahalakshmi Rudraksha',
    category: 'rudraksha',
    origin: 'Nepal Origin • X-Ray Tested',
    planet: 'Shani & Lakshmi',
    rating: 4.8,
    reviewsCount: 251,
    price: 2999,
    mrp: 3999,
    badge: 'Debt & Shani Relief',
    image: 'assets/hero-rudraksha.jpg',
    gallery: ['assets/hero-rudraksha.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Authentic seven-faced Nepal bead blessed for steady income, Saturn pacification, and inner resilience.',
    mantra: 'ॐ हुं नमः',
    vidhi: 'Wear on Monday or Saturday morning after chanting "ॐ हुं नमः" 108 times.',
    benefits: [
      'Safe alternative to Neelam for easing Shani Sade-Sati hardships.',
      'Helps overcome debt cycles and stabilizes business cash flow.',
      'Comes with X-ray compartment verification card.'
    ],
    variants: ['With Saffron Silk Thread', 'With 925 Silver Capping']
  },
  {
    id: 'sphatik-mala',
    name: 'Pure Himalayan Sphatik (Quartz) Mala',
    category: 'mala',
    origin: 'Natural Crystal • 108 Beads',
    planet: 'Chandra & Shukra',
    rating: 4.9,
    reviewsCount: 183,
    price: 2199,
    mrp: 2999,
    badge: 'Cooling & Peace',
    image: 'assets/sphatik-crystal.jpg',
    gallery: ['assets/sphatik-crystal.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Diamond-cut natural rock crystal mala ideal for Devi Puja, anger control, and restful meditation.',
    mantra: 'ॐ ऐं ह्रीं क्लीं चामुण्डायै विच्चे',
    vidhi: 'Wash with raw milk and Gangajal on Friday morning before wearing or using for Devi mantra japa.',
    benefits: [
      'Naturally cools body heat, anger, and restless sleep.',
      'Amplifies mantra power during Gayatri, Saraswati, and Lakshmi sadhana.',
      '100% genuine clear quartz—cool to the touch, never glass.'
    ],
    variants: ['7mm Diamond-Cut (108 Beads)', '8mm Smooth Round (108 Beads)']
  },
  {
    id: 'kashi-puja-box',
    name: 'Royal Kashi Puja & Vastu Dhoop Set',
    category: 'puja',
    origin: 'Varanasi • Pure Loban & Copper',
    planet: 'Vastu Shuddhi',
    rating: 4.8,
    reviewsCount: 162,
    price: 1299,
    mrp: 1750,
    badge: 'Temple Essential',
    image: 'assets/hero-rudraksha.jpg',
    gallery: ['assets/hero-rudraksha.jpg', 'assets/yantra-gems.jpg'],
    desc: 'Handcrafted hammered copper diya, pure Sambrani Loban cups, and sacred Gangajal for daily Sandhya.',
    mantra: 'ॐ भूर्भुवः स्वः',
    vidhi: 'Light one Sambrani cup during Sandhya (dusk) and circulate clockwise through home & workspace.',
    benefits: [
      'Purifies home aura and removes stagnant Vastu energy.',
      'Includes solid hammered brass/copper diya and 24 pure Loban cups.',
      'Ideal housewarming & festive spiritual gift box.'
    ],
    variants: ['Standard Puja Box', 'Deluxe Gift Box + Copper Kalash']
  },
  {
    id: 'char-mukhi-rudraksha',
    name: '4-Mukhi Nepal Saraswati Rudraksha',
    category: 'rudraksha',
    origin: 'Nepal Origin • X-Ray Tested',
    planet: 'Budh (Mercury)',
    rating: 4.9,
    reviewsCount: 198,
    price: 1799,
    mrp: 2499,
    badge: 'Education & Focus',
    image: 'assets/hero-rudraksha.jpg',
    gallery: ['assets/hero-rudraksha.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Blessed by Lord Brahma & Maa Saraswati for memory power, competitive exams, speech, and academic excellence.',
    mantra: 'ॐ ह्रीं नमः',
    vidhi: 'Wear on Wednesday or Thursday morning after chanting "ॐ ह्रीं नमः" 108 times.',
    benefits: [
      'Sharpens memory, analytical thinking, and exam confidence for students.',
      'Strengthens Budh (Mercury) for teachers, coders, writers, and speakers.',
      'Includes ISO X-Ray lab certificate and saffron silk thread.'
    ],
    variants: ['With Saffron Silk Thread', 'With 925 Silver Capping']
  },
  {
    id: 'gauri-shankar-rudraksha',
    name: 'Gauri Shankar Nepal Rudraksha',
    category: 'rudraksha',
    origin: 'Nepal Origin • Rare Conjoined Bead',
    planet: 'Shiva & Shakti',
    rating: 5.0,
    reviewsCount: 112,
    price: 5499,
    mrp: 7200,
    badge: 'Harmony & Peace',
    image: 'assets/hero-rudraksha.jpg',
    gallery: ['assets/hero-rudraksha.jpg', 'assets/mala-bracelet.jpg'],
    desc: 'Naturally joined twin Rudraksha representing Ardhanarishvara for family harmony, marriage bliss, and spiritual peace.',
    mantra: 'ॐ गौरीशंकराय नमः',
    vidhi: 'Wear on Monday morning or place in your home altar after Rudrabhishekam.',
    benefits: [
      'Harmonizes marriage, relationships, and household peace.',
      'Calms emotional stress and deepens meditation.',
      'Rare natural twin formation verified by X-ray lab testing.'
    ],
    variants: ['With 925 Silver Cap + Thread', 'Temple Altar Edition']
  }
];

window.REELS = (window.CATALOG && window.CATALOG.reels) || [
  {
    id: 'reel-1',
    title: 'असली नेपाल रुद्राक्ष की पहचान कैसे करें? (X-Ray Test)',
    duration: '0:48',
    views: '142K',
    tag: 'Rudraksha Guide',
    thumb: 'assets/hero-rudraksha.jpg',
    productId: 'panch-mukhi-nepal-mala',
    summary: 'Acharya Raghav demonstrates the natural 5-compartment X-ray test and water-sink myth vs reality for Nepal Rudraksha.'
  },
  {
    id: 'reel-2',
    title: 'Karungali Malai पहनने के 5 चमत्कारी नियम',
    duration: '0:55',
    views: '98K',
    tag: 'Vedic Protection',
    thumb: 'assets/mala-bracelet.jpg',
    productId: 'karungali-malai',
    summary: 'Learn why Tamil Nadu unpolished Ebony wood (Karungali) is worn for Nazar protection and Mangal strength.'
  },
  {
    id: 'reel-3',
    title: '3D Meru Shri Yantra को घर में कहाँ स्थापित करें?',
    duration: '1:02',
    views: '215K',
    tag: 'Vastu & Wealth',
    thumb: 'assets/yantra-gems.jpg',
    productId: 'meru-shri-yantra',
    summary: 'Exact North-East (Ishan Kon) placement and Friday Kumkum Archana vidhi for Mahalakshmi kripa.'
  },
  {
    id: 'reel-4',
    title: 'Pyrite & Tiger Eye Bracelet: किस हाथ में पहनें?',
    duration: '0:41',
    views: '176K',
    tag: 'Dhan-Yog',
    thumb: 'assets/pyrite-bracelet.jpg',
    productId: 'pyrite-dhan-bracelet',
    summary: 'Right hand vs left hand rule for Golden Pyrite & Tiger Eye bracelets to attract business growth.'
  },
  {
    id: 'reel-5',
    title: 'असली हिमालयन स्फटिक माला की ठंडक और पहचान',
    duration: '0:46',
    views: '112K',
    tag: 'Peace & Chandra',
    thumb: 'assets/sphatik-crystal.jpg',
    productId: 'sphatik-mala',
    summary: 'How to distinguish real natural Himalayan quartz (Sphatik) from glass beads in 30 seconds.'
  },
  {
    id: 'reel-6',
    title: 'Pukhraj vs Neelam: रत्न पहनने से पहले यह ज़रूर देखें',
    duration: '0:58',
    views: '189K',
    tag: 'Vedic Ratna',
    thumb: 'assets/pukhraj-neelam.jpg',
    productId: 'ceylon-pukhraj',
    summary: 'Quick astrological guide to Ceylon Yellow Sapphire & Blue Sapphire lab certification.'
  }
];

window.VIDEOS = (window.CATALOG && window.CATALOG.videos) || [
  {
    id: 'vid-1',
    title: 'Kashi Prana Pratishtha: हमारे रत्न और रुद्राक्ष कैसे सिद्ध होते हैं?',
    duration: '06:24',
    speaker: 'Pt. Vishwanath Shastri (Kashi)',
    category: 'Sacred Ritual',
    thumb: 'assets/hero-rudraksha.jpg',
    productId: 'ek-mukhi-rudraksha',
    chapters: ['00:00 Panchamrit Snan', '02:10 Rudrabhishekam', '04:30 Beej Mantra Sankalp'],
    summary: 'Step inside our Varanasi sanctum to witness how every Rudraksha, Mala, and Yantra is energized with authentic Vedic mantras before dispatch.'
  },
  {
    id: 'vid-2',
    title: 'Pukhraj vs Neelam: अपनी कुंडली के अनुसार सही रत्न कैसे चुनें?',
    duration: '08:15',
    speaker: 'Acharya Meenakshi Sharma',
    category: 'Kundli Masterclass',
    thumb: 'assets/yantra-gems.jpg',
    productId: 'ceylon-pukhraj',
    chapters: ['00:00 Guru & Shani Lagna', '03:20 Ratti Weight Calculation', '06:05 Trial Period Rules'],
    summary: 'A complete guide to understanding Ceylon Yellow Sapphire (Pukhraj) and Blue Sapphire (Neelam) without falling for fake treatments.'
  },
  {
    id: 'vid-3',
    title: 'Shani Sade-Sati में 7-Mukhi Rudraksha और Navratna के अचूक उपाय',
    duration: '05:40',
    speaker: 'Jyotishacharya Devendra Mishra',
    category: 'Graha Shanti',
    thumb: 'assets/mala-bracelet.jpg',
    productId: 'sat-mukhi-rudraksha',
    chapters: ['00:00 Sade-Sati Phases', '02:05 7-Mukhi vs Neelam', '04:15 Saturday Mantra'],
    summary: 'Discover safe, side-effect-free Vedic remedies for Shani Mahadasha and Sade-Sati using 7-Mukhi Nepal Rudraksha.'
  }
];


/* ==========================================================
   ADMIN PANEL LIVE OVERRIDE SYNC (localStorage)
   ========================================================== */
(function () {
  try {
    const customProds = !window.CATALOG && localStorage.getItem('satvikurja_admin_products');
    if (customProds) {
      const parsed = JSON.parse(customProds);
      if (Array.isArray(parsed) && parsed.length) window.PRODUCTS = parsed;
    }
    const customReels = !window.CATALOG && localStorage.getItem('satvikurja_admin_reels');
    if (customReels) {
      const parsed = JSON.parse(customReels);
      if (Array.isArray(parsed) && parsed.length) window.REELS = parsed;
    }
    const customVideos = !window.CATALOG && localStorage.getItem('satvikurja_admin_videos');
    if (customVideos) {
      const parsed = JSON.parse(customVideos);
      if (Array.isArray(parsed) && parsed.length) window.VIDEOS = parsed;
    }
    const settingsRaw = window.siteStore ? window.siteStore('satvikurja_admin_settings') : localStorage.getItem('satvikurja_admin_settings');
    window.SITE_SETTINGS = settingsRaw ? JSON.parse(settingsRaw) : {};

    // Apply live banner/offer text overrides on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', () => {
      const s = window.SITE_SETTINGS || {};
      if (s.announcement) {
        const ab = document.querySelector('.announcement-bar p');
        if (ab) ab.textContent = s.announcement;
      }
      if (s.heroTitle) {
        const ht = document.querySelector('.hero-title');
        if (ht) ht.innerHTML = s.heroTitle;
      }
      if (s.heroSubtitle) {
        const hs = document.querySelector('.hero-subtitle');
        if (hs) hs.textContent = s.heroSubtitle;
      }
      if (s.urgencyText) {
        const ur = document.querySelector('.pdp-urgency-strip');
        if (ur) ur.textContent = s.urgencyText;
      }
      if (s.paydayTitle) {
        const pt = document.querySelector('.pdp-offer-ticket h4');
        if (pt) pt.textContent = s.paydayTitle;
      }
      if (s.paydaySave) {
        const ps = document.querySelector('.pdp-save-green');
        if (ps) ps.textContent = s.paydaySave;
      }
    });
  } catch (_) {}
})();


/* Items added in the admin may leave optional fields out; the pages expect them. */
[
  [window.PRODUCTS, ['origin', 'planet', 'badge', 'desc', 'mantra', 'vidhi'], 'benefits'],
  [window.REELS, ['tag', 'views', 'duration', 'summary']],
  [window.VIDEOS, ['category', 'speaker', 'duration', 'summary'], 'chapters'],
].forEach(([items, texts, list]) => (items || []).forEach((item) => {
  texts.forEach((k) => { if (item[k] == null) item[k] = ''; });
  if (list && !item[list]) item[list] = [];
}));


/* Live Kashi Sanctum Signature Picks (Spotlight) Sync */
document.addEventListener('DOMContentLoaded', () => {
  const s = window.SITE_SETTINGS || {};
  const spotSec = document.querySelector('.spotlight-section');
  if (!spotSec || !s.spotTitle) return;

  const h2 = spotSec.querySelector('.section-title');
  if (h2 && s.spotHeading) h2.textContent = s.spotHeading;

  const mainProd = (window.PRODUCTS || []).find(p => p.id === s.spotMainProd);
  const heroCard = spotSec.querySelector('.spotlight-hero-card');
  if (heroCard) {
    if (mainProd) {
      heroCard.href = `product.html?id=${mainProd.id}`;
      const img = heroCard.querySelector('img');
      if (img) img.src = mainProd.image;
    }
    const b = heroCard.querySelector('.badge-saffron');
    const t = heroCard.querySelector('h3');
    const d = heroCard.querySelector('p');
    if (b && s.spotBadge) b.textContent = s.spotBadge;
    if (t && s.spotTitle) t.textContent = s.spotTitle;
    if (d && s.spotDesc) d.textContent = s.spotDesc;
  }

  const sideList = spotSec.querySelector('.spotlight-side-list');
  const sideIds = [s.spotSide1, s.spotSide2, s.spotSide3].filter(Boolean);
  if (sideList && sideIds.length) {
    const prods = sideIds.map(id => (window.PRODUCTS || []).find(p => p.id === id)).filter(Boolean);
    if (prods.length) {
      sideList.innerHTML = prods.map(p => `
        <a href="product.html?id=${p.id}" class="spotlight-mini">
          <img src="${p.image}" alt="${p.name}" />
          <div>
            <span class="product-origin">${p.origin}</span>
            <h4 style="color:#260A04; font-size:0.98rem;">${p.name}</h4>
            <strong style="color:#E04F00;">₹${p.price.toLocaleString('en-IN')}</strong>
          </div>
        </a>
      `).join('');
    }
  }
});


/* Live Banner Image / Video (.mp4/.webm) Sync for Hero, Consultation, Spotlight & PDP Banners */
document.addEventListener('DOMContentLoaded', () => {
  const s = window.SITE_SETTINGS || {};
  function applyBannerMedia(containerSelector, mediaUrl) {
    if (!mediaUrl) return;
    const container = document.querySelector(containerSelector);
    if (!container) return;
    const isVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(mediaUrl);
    if (isVideo) {
      const existingImg = container.querySelector('img');
      const vid = document.createElement('video');
      vid.src = mediaUrl;
      vid.autoplay = true;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.style.cssText = 'width:100%; height:100%; object-fit:cover; border-radius:inherit;';
      if (existingImg) existingImg.replaceWith(vid);
      else container.prepend(vid);
    } else {
      const existingImg = container.querySelector('img');
      if (existingImg) existingImg.src = mediaUrl;
    }
  }

  applyBannerMedia('.hero-image-frame', s.heroMedia);
  // a photo or video chosen in the admin panel replaces the Kundli drawing
  if (s.consultMedia) document.querySelector('.consult-visual .kundli')?.remove();
  applyBannerMedia('.consult-visual', s.consultMedia);
  applyBannerMedia('.spotlight-hero-card', s.spotMedia);
  if (s.pdpBannerMedia) {
    const pdpBanner = document.querySelector('.pdp-wide-banner');
    if (pdpBanner && !/\.(mp4|webm|ogg)(\?.*)?$/i.test(s.pdpBannerMedia)) {
      pdpBanner.style.backgroundImage = `linear-gradient(120deg, rgba(26,7,3,0.92), rgba(68,22,6,0.85)), url('${s.pdpBannerMedia}')`;
    }
  }
});
