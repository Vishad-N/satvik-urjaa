// The home page's Panchang as a calendar: a month of tithis, or one day by the hour.
// Every value is calculated in panchang.js. All dates and times are Indian.
(function () {
  const root = document.getElementById('panchangCalendar');
  if (!root || !window.panchang) return;
  const DAY = 86400000;
  const HOUR = 3600000;
  const HOUR_HEIGHT = 46; // same as --hour in theme.css
  const DAY_LORDS = ['Surya (Sun)', 'Chandra (Moon)', 'Mangal (Mars)', 'Budh (Mercury)', 'Guru (Jupiter)', 'Shukra (Venus)', 'Shani (Saturn)'];
  const $ = (id) => document.getElementById(id);
  const body = $('pcalBody');

  // A day is its date at 0h UTC, as in panchang.js
  const dayOf = (ms) => Math.floor((ms + 5.5 * HOUR) / DAY) * DAY;
  const midnight = (day) => day - 5.5 * HOUR;
  const date = (day, options) => new Date(day).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
  // Half a minute more, because the time format cuts seconds off
  const clock = (ms) => new Date(ms + 30000).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
  const range = ([from, to]) => `${clock(from)} to ${clock(to)}`;
  const monthStart = (day, step = 0) => { const d = new Date(day); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + step, 1); };

  const known = new Map();
  const panchangOf = (day) => {
    if (!known.has(day)) known.set(day, window.panchang(midnight(day) + 12 * HOUR));
    return known.get(day);
  };

  let today = dayOf(Date.now());
  let chosen = today;
  let shown = monthStart(today);
  let view = 'month';

  // The moon as it looks that morning: the lit limb is a half circle, the inner edge an ellipse
  function moon({ sunrise, tithi, paksha }) {
    const angle = tithi.angle;
    const waxing = paksha.startsWith('Shukla');
    const width = Math.abs(Math.cos(angle * Math.PI / 180) * 7).toFixed(2);
    const crescent = angle < 90 || angle > 270;
    const limb = waxing ? 1 : 0;
    const inner = crescent ? 1 - limb : limb;
    return `<svg class="pcal-moon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/><path d="M8 1A7 7 0 0 ${limb} 8 15A${width} 7 0 0 ${inner} 8 1Z"/></svg>`;
  }

  const special = (name) => ({ Purnima: 'full', Amavasya: 'new', Ekadashi: 'fast' })[name] ?? '';

  function monthView() {
    const first = shown - new Date(shown).getUTCDay() * DAY;
    const end = monthStart(shown, 1);
    const weeks = Math.ceil((end - first) / (7 * DAY));
    const cells = Array.from({ length: weeks * 7 }, (_, i) => {
      const day = first + i * DAY;
      const p = panchangOf(day);
      const state = [day < shown || day >= end ? 'out' : '', day === today ? 'today' : ''].join(' ');
      return `<button type="button" class="pcal-cell ${state}" data-day="${day}" aria-pressed="${day === chosen}" tabindex="${day === chosen ? 0 : -1}"
        ${day === today ? 'aria-current="date"' : ''} aria-label="${date(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${p.tithi.name}, ${p.paksha}">
        <span class="pcal-top"><b>${new Date(day).getUTCDate()}</b>${moon(p)}</span>
        <span class="pcal-tithi ${special(p.tithi.name)}">${p.tithi.name}</span></button>`;
    }).join('');
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n) => `<span>${n}</span>`).join('');
    body.className = 'pcal-body';
    body.innerHTML = `<div class="pcal-week" aria-hidden="true">${names}</div><div class="pcal-grid" role="group" aria-label="${date(shown, { month: 'long', year: 'numeric' })}">${cells}</div>`;
  }

  function dayView() {
    const p = panchangOf(chosen);
    const start = midnight(chosen);
    const y = (ms) => ((ms - start) / HOUR) * HOUR_HEIGHT;
    const block = (kind, name, [from, to]) => `<div class="pcal-event ${kind}" style="top:${y(from).toFixed(1)}px;height:${Math.max(28, y(to) - y(from)).toFixed(1)}px"><b>${name}</b> <span>${range([from, to])}</span></div>`;
    const mark = (kind, name, at, top) => `<div class="pcal-event ${kind}" style="top:${top.toFixed(1)}px;height:28px"><b>${name}</b> <span>${clock(at)}</span></div>`;

    // What ends on this date, moved down where two would cover each other
    let free = 0;
    const ends = [['Tithi', p.tithi], ['Nakshatra', p.nakshatra], ['Yoga', p.yoga], ['Karana', p.karana]]
      .filter(([, x]) => x.end < start + DAY)
      .sort((a, b) => a[1].end - b[1].end)
      .map(([kind, x]) => {
        const top = Math.min(Math.max(y(x.end), free), 24 * HOUR_HEIGHT - 28);
        free = top + 31;
        return mark('end', `${kind} <i>${x.name} ends</i>`, x.end, top);
      }).join('');
    const hours = Array.from({ length: 23 }, (_, h) => `<span style="top:${(h + 1) * HOUR_HEIGHT}px">${(h + 1) % 12 || 12} ${h + 1 < 12 ? 'AM' : 'PM'}</span>`).join('');

    body.className = 'pcal-body pcal-day';
    body.innerHTML = `<div class="pcal-heads"><span>Timings</span><span>Ends at</span></div>
      <div class="pcal-scroll" tabindex="0" role="region" aria-label="Hours of ${date(chosen, { weekday: 'long', day: 'numeric', month: 'long' })}">
        <div class="pcal-hours"><div class="pcal-gutter" aria-hidden="true">${hours}</div>
          <div class="pcal-col">${mark('sun', 'Sunrise', p.sunrise, y(p.sunrise) - 28)}${p.abhijit ? block('abhijit', 'Abhijit', p.abhijit) : ''}${block('rahu', 'Rahu Kaal', p.rahu)}${mark('sun', 'Sunset', p.sunset, y(p.sunset) + 2)}</div>
          <div class="pcal-col">${ends}</div>
          <div class="pcal-now" id="pcalNow" hidden></div></div></div>`;
    now();
    // Open where the day's timings start, not at midnight
    body.querySelector('.pcal-scroll').scrollTop = y(Math.min(p.rahu[0], p.abhijit?.[0] ?? Infinity)) - 70;
  }

  function now() {
    const line = $('pcalNow');
    if (!line) return;
    line.hidden = chosen !== today;
    line.style.top = `${((Date.now() - midnight(today)) / HOUR) * HOUR_HEIGHT}px`;
  }

  function details() {
    const p = panchangOf(chosen);
    const until = (ms) => `until ${clock(ms)}${ms + 30000 >= midnight(chosen) + DAY ? ' next day' : ''}`;
    const facts = [
      ['Tithi', p.tithi.name, until(p.tithi.end)],
      ['Nakshatra', p.nakshatra.name, until(p.nakshatra.end)],
      ['Yoga', p.yoga.name, until(p.yoga.end)],
      ['Month', p.month.purnimanta, `Amanta: ${p.month.amanta}`],
      ['Sunrise', clock(p.sunrise), `Sunset ${clock(p.sunset)}`],
      ['Abhijit', p.abhijit ? clock(p.abhijit[0]) : 'Avoid on Wed', p.abhijit ? `to ${clock(p.abhijit[1])}` : '', 'abhijit'],
      ['Rahu Kaal', clock(p.rahu[0]), `to ${clock(p.rahu[1])}`, 'rahu'],
      ['Day lord', DAY_LORDS[p.weekday], `Karan: ${p.karana.name}`],
    ];
    $('pcalChosen').textContent = `${date(chosen, { weekday: 'long', day: 'numeric', month: 'long' })}, ${p.paksha}`;
    $('pcalYears').textContent = `Vikram Samvat ${p.month.vikram}, Shaka ${p.month.shaka}`;
    $('pcalFacts').innerHTML = facts.map(([name, value, note, key = '']) => `<div class="${key}"><dt>${name}</dt><dd><strong>${value}</strong><span>${note}</span></dd></div>`).join('');
  }

  function render() {
    $('pcalTitle').textContent = view === 'month' ? date(shown, { month: 'long', year: 'numeric' }) : date(chosen, { day: 'numeric', month: 'long', year: 'numeric' });
    for (const [id, step] of [['pcalPrev', 'Previous'], ['pcalNext', 'Next']]) $(id).setAttribute('aria-label', `${step} ${view}`);
    root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
    if (view === 'month') monthView(); else dayView();
    details();
  }

  function choose(day, focus) {
    chosen = day;
    shown = monthStart(day);
    render();
    if (focus) body.querySelector(`[data-day="${day}"]`)?.focus();
  }

  function move(step) {
    if (view === 'day') return choose(chosen + step * DAY);
    // The same date in the next month, or its last day
    const target = monthStart(shown, step);
    const last = new Date(monthStart(target, 1) - DAY).getUTCDate();
    choose(target + (Math.min(new Date(chosen).getUTCDate(), last) - 1) * DAY);
  }

  $('pcalPrev').addEventListener('click', () => move(-1));
  $('pcalNext').addEventListener('click', () => move(1));
  $('pcalToday').addEventListener('click', () => choose(today));
  root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { view = b.dataset.view; render(); }));
  body.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-day]');
    if (cell) choose(Number(cell.dataset.day), true);
  });
  body.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step || !e.target.closest('[data-day]')) return;
    e.preventDefault();
    choose(chosen + step * DAY, true);
  });

  render();
  setInterval(() => {
    const date = dayOf(Date.now());
    if (date === today) return now();
    const followed = chosen === today;
    today = date;
    if (followed) choose(today); else render();
  }, 60000);
})();
