/* ==========================================================
   SATVIK URJA — Spiritual Motion, Havan Embers & Temple Bell FX
   ========================================================== */

(function () {
  // 1. Live Havan Embers & Golden Sparks Canvas on Hero & Page Banners
  const darkTargets = document.querySelectorAll('.hero, .page-banner, .rashi-box');
  darkTargets.forEach((section) => {
    if (getComputedStyle(section).position === 'static') {
      section.style.position = 'relative';
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'havan-embers-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    section.insertBefore(canvas, section.firstChild);

    const ctx = canvas.getContext('2d');
    let w = (canvas.width = section.offsetWidth);
    let h = (canvas.height = section.offsetHeight);

    const count = section.classList.contains('hero') ? 42 : 22;
    const embers = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.1 + Math.random() * 2.6,
      vy: 0.35 + Math.random() * 0.85,
      vx: (Math.random() - 0.5) * 0.45,
      alpha: 0.25 + Math.random() * 0.65,
      hue: Math.random() > 0.35 ? '#F4DB18' : '#FAE45A'
    }));

    function resize() {
      w = canvas.width = section.offsetWidth;
      h = canvas.height = section.offsetHeight;
    }
    window.addEventListener('resize', resize);

    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const e of embers) {
        e.y -= e.vy;
        e.x += e.vx + Math.sin(e.y * 0.02) * 0.25;
        if (e.y < -10) {
          e.y = h + 10;
          e.x = Math.random() * w;
        }
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = e.hue;
        ctx.globalAlpha = e.alpha * (0.65 + 0.35 * Math.sin(Date.now() * 0.004 + e.x));
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#F4DB18';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      requestAnimationFrame(tick);
    }
    tick();
  });

  // 1b. Sleek Editorial Top Scroll Progress Bar & Header Elevation
  const progressBar = document.createElement('div');
  progressBar.id = 'satvikScrollProgress';
  progressBar.className = 'satvik-scroll-progress';
  document.body.appendChild(progressBar);

  const siteHeader = document.querySelector('.site-header');
  function updateScrollProgress() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    progressBar.style.width = `${pct}%`;
    if (siteHeader) {
      siteHeader.classList.toggle('scrolled', scrollTop > 18);
    }
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // 2. Scroll-Reveal Motion for Cards & Sections
  const revealEls = document.querySelectorAll(
    '.cat-card, .product-card, .promise-card, .video-card, .discussion-card, .review-card, .panchang-modern-card, .astro-talk-card, .horoscope-box, .matter-card-lux, .spotlight-hero-card, .spotlight-mini, .hub-rec-card, .testi-card, .faq-item'
  );
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('sacred-reveal-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealEls.forEach((el, i) => {
      if (el.closest('.watch-buy-item')) return;
      el.classList.add('sacred-reveal');
      el.style.transitionDelay = `${(i % 4) * 65}ms`;
      io.observe(el);
    });
  }

  // 3. Floating Temple Bell (Icon-Only, Continuous Gentle Motion, Page-Aware Position)
  const isPdp = !!document.querySelector('.pdp-main');
  const bellWidget = document.createElement('div');
  bellWidget.className = `temple-bell-widget ${isPdp ? 'is-pdp' : ''}`;
  bellWidget.innerHTML = `
    <button class="temple-bell-btn" id="templeBellBtn" title="Ring Temple Bell (मंदिर घंटी बजाएं)" aria-label="Ring Temple Bell">
      <span class="bell-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v2"/><path d="M6.5 15c0-4 2.2-8 5.5-8s5.5 4 5.5 8l2 2.5H4.5L6.5 15Z"/><path d="M10 17.5a2 2 0 0 0 4 0"/></svg></span>
    </button>
  `;
  document.body.appendChild(bellWidget);

  const bellAudio = new Audio('assets/temple-bell.mp3');
  bellAudio.preload = 'auto';

  function playTempleBellSound() {
    try {
      bellAudio.currentTime = 0;
      const playPromise = bellAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => playSynthBell());
      }
    } catch (_) {
      playSynthBell();
    }
  }

  function playSynthBell() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Master warm low-pass filter for authentic cast-brass resonance
      const master = ctx.createBiquadFilter();
      master.type = 'lowpass';
      master.frequency.setValueAtTime(4200, now);
      master.frequency.exponentialRampToValueAtTime(1100, now + 3.8);
      master.connect(ctx.destination);

      // 1. Metallic Clapper Strike Transient
      const strikeOsc = ctx.createOscillator();
      const strikeGain = ctx.createGain();
      strikeOsc.type = 'triangle';
      strikeOsc.frequency.setValueAtTime(2950, now);
      strikeOsc.frequency.exponentialRampToValueAtTime(1420, now + 0.08);
      strikeGain.gain.setValueAtTime(0.28, now);
      strikeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      strikeOsc.connect(strikeGain);
      strikeGain.connect(master);
      strikeOsc.start(now);
      strikeOsc.stop(now + 0.14);

      // 2. Authentic Inharmonic Cast-Brass Temple Bell Partials (with natural beating)
      const baseFreq = 440;
      const partials = [
        { ratio: 0.5, amp: 0.24, dur: 4.5 },   // Deep Hum (ॐ resonance)
        { ratio: 1.0, amp: 0.30, dur: 4.2 },   // Prime
        { ratio: 1.183, amp: 0.18, dur: 3.6 }, // Minor third (classic bell shimmer)
        { ratio: 1.506, amp: 0.15, dur: 3.1 }, // Quint
        { ratio: 2.0, amp: 0.22, dur: 2.8 },   // Nominal octave
        { ratio: 2.756, amp: 0.11, dur: 2.0 }, // Upper metallic ring
        { ratio: 3.39, amp: 0.07, dur: 1.4 },
        { ratio: 4.07, amp: 0.05, dur: 1.0 }
      ];

      partials.forEach((p) => {
        // Dual slightly-detuned oscillators create the natural temple bell "throb/beating"
        [0, 1.4].forEach((detuneHz) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(baseFreq * p.ratio + detuneHz, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(p.amp * 0.5, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + p.dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now);
          osc.stop(now + p.dur + 0.05);
        });
      });
    } catch (_) {
      // Fallback if audio context blocked
    }
  }

  const bellBtn = document.getElementById('templeBellBtn');
  bellBtn.addEventListener('click', () => {
    bellBtn.classList.remove('ringing');
    void bellBtn.offsetWidth;
    bellBtn.classList.add('ringing');
    playTempleBellSound();

    const toastEl = document.getElementById('toast');
    if (toastEl) {
      toastEl.textContent = '🔔 ॐ नमः शिवाय — शुभ एवं मंगलमय हो!';
      toastEl.classList.add('show');
      setTimeout(() => toastEl.classList.remove('show'), 2600);
    }
  });
})();


/* ==========================================================
   4. CHAT WITH SEVAK / ACHARYA + MOBILE MENU + WISHLIST
   ========================================================== */
(function () {
  // Wishlist helper available globally
  window.getWishlist = function () {
    return JSON.parse(localStorage.getItem('satvikurja_wishlist') || '[]');
  };

  window.toggleWishlist = function (id, btnEl) {
    let list = window.getWishlist();
    const exists = list.includes(id);
    if (exists) list = list.filter((x) => x !== id);
    else list.push(id);
    localStorage.setItem('satvikurja_wishlist', JSON.stringify(list));

    document.querySelectorAll(`.wishlist-btn[data-wish="${id}"]`).forEach((b) => {
      b.classList.toggle('saved', !exists);
      b.innerHTML = !exists ? '♥' : '♡';
    });

    const toastEl = document.getElementById('toast');
    if (toastEl) {
      toastEl.textContent = !exists ? '♥ Saved to your Sacred Wishlist' : 'Removed from Wishlist';
      toastEl.classList.add('show');
      setTimeout(() => toastEl.classList.remove('show'), 2200);
    }
  };

  // Mobile Minimal Action Icons (Finder/Energy + 3-Line Hamburger) & Slide-Out Drawer
  const headerActions = document.querySelector('.header-actions');
  if (headerActions) {
    if (!headerActions.querySelector('.mobile-finder-btn')) {
      const finderLink = document.createElement('a');
      finderLink.href = 'finder.html';
      finderLink.className = 'mobile-finder-btn';
      finderLink.title = 'Kundli & Spiritual Finder';
      finderLink.setAttribute('aria-label', 'Kundli & Spiritual Finder');
      finderLink.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="7" r="3.5"/><path d="M4 19a6 6 0 0 1 9.2-5"/><polygon points="17 9 13 15 16.5 15 15.5 20 20 13.5 16.5 13.5 17 9" fill="#F4DB18" stroke="#F4DB18" stroke-width="0.6"/></svg>';
      const cartBtn = headerActions.querySelector('#cartTriggerBtn');
      if (cartBtn) {
        headerActions.insertBefore(finderLink, cartBtn);
      } else {
        headerActions.appendChild(finderLink);
      }
    }

    const burger = document.createElement('button');
    burger.className = 'mobile-menu-btn';
    burger.setAttribute('aria-label', 'Open Navigation Menu');
    burger.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
    headerActions.appendChild(burger);

    const drawer = document.createElement('aside');
    drawer.className = 'mobile-drawer';
    drawer.innerHTML = `
      <div class="mobile-drawer-head">
        <strong>SATVIK URJA</strong>
        <button class="close-btn" id="closeMobileNav">&times;</button>
      </div>
      <nav class="mobile-nav-list">
        <a href="index.html">Home</a>
        <a href="rudraksha.html">Nepal Rudraksha</a>
        <a href="category.html?cat=gemstone">Energy Stones &amp; Gemstones</a>
        <a href="product.html?id=karungali-malai">Karungali Mala</a>
        <a href="category.html?cat=yantra">Vaastu &amp; Yantras</a>
        <a href="category.html?cat=bracelet">Spiritual Jewellery &amp; Bracelets</a>
        <a href="category.html?cat=puja">Gift Hampers &amp; Puja</a>
        <a href="finder.html">All-in-One Spiritual Finder</a>
        <a href="numerology.html">Numerology Calculator</a>
        <a href="rashi.html">Rashi / Zodiac Finder</a>
        <a href="about.html">About Us &amp; Support</a>
        <button type="button" id="mobileDrawerCartBtn" style="margin:10px 16px 4px;padding:10px 14px;border-radius:999px;border:1px solid #D9BE00;background:#FFFFFF;color:#181818;font-weight:600;cursor:pointer;text-align:left;">Open Sacred Bag</button>
      </nav>
    `;
    document.body.appendChild(drawer);

    burger.addEventListener('click', () => drawer.classList.add('open'));
    drawer.querySelector('#closeMobileNav').addEventListener('click', () => drawer.classList.remove('open'));
    const mobileCartBtn = drawer.querySelector('#mobileDrawerCartBtn');
    if (mobileCartBtn) {
      mobileCartBtn.addEventListener('click', () => {
        drawer.classList.remove('open');
        const cartBtn = document.getElementById('cartTriggerBtn');
        if (cartBtn) cartBtn.click();
      });
    }
  }

  // Chat with Sevak / Acharya Popup (No floating corner button; opens only via product page Chat Now)
  const sevakWrap = document.createElement('div');
  sevakWrap.className = 'sevak-widget';
  sevakWrap.innerHTML = `
    <div class="sevak-box" id="sevakBox">
      <div class="sevak-head">
        <div>
          <strong style="font-size:0.92rem;">आचार्य सेवक (Acharya Sevak)</strong>
          <div style="font-size:0.72rem; color:#C4C4C4;">Vedic Astrology &amp; Ratna Guide</div>
        </div>
        <button class="close-btn" id="sevakCloseBtn">&times;</button>
      </div>
      <div class="sevak-msgs" id="sevakMsgs">
        <div class="sevak-msg bot">प्रणाम! 🙏 मैं आचार्य सेवक हूँ। बताइए, आपको किस राशि, करियर या समस्या के लिए रुद्राक्ष या रत्न चाहिए?</div>
      </div>
      <div class="sevak-chips">
        <button class="sevak-chip" data-q="पढ़ाई और एकाग्रता के लिए?">पढ़ाई के लिए?</button>
        <button class="sevak-chip" data-q="शनि साढ़ेसाती उपाय?">शनि उपाय?</button>
        <button class="sevak-chip" data-q="मेरा मूलांक और रत्न बताएं">मूलांक / रत्न?</button>
      </div>
      <form class="sevak-form" id="sevakForm">
        <input type="text" id="sevakInput" placeholder="अपना सवाल लिखें..." required />
        <button type="submit" class="btn-saffron-sm">Send</button>
      </form>
    </div>
  `;
  document.body.appendChild(sevakWrap);

  const box = document.getElementById('sevakBox');
  const msgs = document.getElementById('sevakMsgs');
  const input = document.getElementById('sevakInput');

  const sevakToggle = document.getElementById('sevakToggleBtn');
  if (sevakToggle) sevakToggle.addEventListener('click', () => box.classList.toggle('open'));
  document.getElementById('sevakCloseBtn').addEventListener('click', () => box.classList.remove('open'));

  function replySevak(q) {
    const userDiv = document.createElement('div');
    userDiv.className = 'sevak-msg user';
    userDiv.textContent = q;
    msgs.appendChild(userDiv);

    const low = q.toLowerCase();
    let ans = 'आपके जन्म विवरण के अनुसार सही रत्न या रुद्राक्ष जानने के लिए हमारा <a href="finder.html" style="color:#222222;font-weight:700;text-decoration:underline;">All-in-One Finder</a> आज़माएं!';
    if (low.includes('पढ़ाई') || low.includes('study') || low.includes('exam')) {
      ans = 'पढ़ाई और एकाग्रता के लिए <a href="product.html?id=char-mukhi-rudraksha" style="color:#222222;font-weight:700;text-decoration:underline;">4-Mukhi Saraswati Rudraksha</a> और 5-मुखी माला सबसे उत्तम हैं।';
    } else if (low.includes('शनि') || low.includes('shani')) {
      ans = 'शनि साढ़ेसाती और शांति के लिए <a href="product.html?id=sat-mukhi-rudraksha" style="color:#222222;font-weight:700;text-decoration:underline;">7-Mukhi Mahalakshmi Rudraksha</a> या <a href="product.html?id=neelam-blue-sapphire" style="color:#222222;font-weight:700;text-decoration:underline;">Ceylon Neelam</a> श्रेष्ठ हैं।';
    } else if (low.includes('मूलांक') || low.includes('numerology') || low.includes('रत्न')) {
      ans = 'अपना मूलांक व भाग्यांक जानने के लिए <a href="numerology.html" style="color:#222222;font-weight:700;text-decoration:underline;">Numerology Calculator</a> खोलें—यह तुरंत 3 शुभ आइटम्स सुझाएगा।';
    }

    const botDiv = document.createElement('div');
    botDiv.className = 'sevak-msg bot';
    botDiv.innerHTML = ans;
    msgs.appendChild(botDiv);
    msgs.scrollTop = msgs.scrollHeight;
  }

  sevakWrap.querySelectorAll('.sevak-chip').forEach((chip) => {
    chip.addEventListener('click', () => replySevak(chip.dataset.q));
  });

  document.getElementById('sevakForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = '';
    replySevak(val);
  });
})();


/* ==========================================================
   5. SOFT AMBIENT BACKGROUND MUSIC PLAYER (AUTO + MUTE TOGGLE)
   ========================================================== */
(function () {
  const bgAudio = new Audio('assets/bg-music.mp3');
  bgAudio.loop = true;
  bgAudio.volume = 0.12;
  bgAudio.preload = 'auto';

  let isMuted = localStorage.getItem('satvikurja_bgm_muted') === 'true';
  let started = false;
  const savedTime = parseFloat(sessionStorage.getItem('satvikurja_bgm_time') || '0');
  if (savedTime > 0) {
    bgAudio.addEventListener('loadedmetadata', () => {
      if (savedTime < bgAudio.duration) bgAudio.currentTime = savedTime;
    }, { once: true });
  }

  // Persist playback timestamp continuously so page transitions don't restart the track
  setInterval(() => {
    if (!bgAudio.paused && bgAudio.currentTime > 0) {
      sessionStorage.setItem('satvikurja_bgm_time', String(bgAudio.currentTime));
    }
  }, 400);
  window.addEventListener('pagehide', () => {
    if (bgAudio.currentTime > 0) {
      sessionStorage.setItem('satvikurja_bgm_time', String(bgAudio.currentTime));
    }
  });

  const iconMusicOn = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const iconMusicOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

  const btn = document.createElement('button');
  btn.className = 'bgm-toggle-btn';
  btn.id = 'bgmToggleBtn';
  btn.title = 'Toggle Sacred Background Music';
  btn.innerHTML = isMuted ? iconMusicOff : iconMusicOn;

  const bellWidget = document.querySelector('.temple-bell-widget');
  if (bellWidget) {
    bellWidget.insertBefore(btn, bellWidget.firstChild);
  } else {
    document.body.appendChild(btn);
  }

  function tryStartMusic() {
    if (isMuted || started) return;
    const p = bgAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        started = true;
        btn.innerHTML = iconMusicOn;
      }).catch(() => {
        // Browser blocked autoplay until first user gesture
      });
    }
  }

  tryStartMusic();
  const unlock = () => {
    tryStartMusic();
    if (started) {
      document.removeEventListener('click', unlock);
      document.removeEventListener('scroll', unlock);
    }
  };
  document.addEventListener('click', unlock, { passive: true });
  document.addEventListener('scroll', unlock, { passive: true });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    isMuted = !isMuted;
    localStorage.setItem('satvikurja_bgm_muted', String(isMuted));
    if (isMuted) {
      bgAudio.pause();
      btn.innerHTML = iconMusicOff;
    } else {
      bgAudio.play().then(() => { started = true; }).catch(() => {});
      btn.innerHTML = iconMusicOn;
    }
  });
})();
