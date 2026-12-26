// The Panchang of a day at Varanasi, worked out from the positions of the sun
// and the moon (series from Meeus, "Astronomical Algorithms", ch. 22, 25, 47).
// As in printed Panchangs, a day takes the tithi, nakshatra, yoga and karana
// that hold at its sunrise. Checked in backend/test/panchang.test.js.
(function (root) {
  const LAT = 25.3176;
  const LON = 82.9739;
  const DAY = 86400000;
  const IST = 5.5 * 3600000;
  const rad = Math.PI / 180;
  const sin = (deg) => Math.sin(deg * rad);
  const cos = (deg) => Math.cos(deg * rad);
  const norm = (deg) => ((deg % 360) + 360) % 360;

  const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];
  const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
  const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shoola', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
  const KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];
  const MONTHS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashwin', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
  // Which eighth of the daytime is Rahu Kaal, Sunday first
  const RAHU = [8, 2, 7, 5, 6, 4, 3];

  // Moon's longitude: multiples of D, M, M', F and the size in millionths of a degree
  const MOON = [
    [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
    [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
    [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
    [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
    [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
    [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
    [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
    [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
    [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
    [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110],
  ];

  // Sun and moon from the mean equinox of the day, and the Lahiri ayanamsa, in degrees
  function sky(ms) {
    // 70 seconds: how far the clock is behind the even time the series use
    const T = ((ms + 70000) / DAY - 10957.5) / 36525;
    const M = 357.52911 + 35999.05029 * T;
    const D = 297.8501921 + 445267.1114034 * T;
    const Mm = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
    const F = 93.272095 + 483202.0175233 * T;
    const L = 218.3164477 + 481267.88123421 * T;
    const E = 1 - 0.002516 * T;
    let sum = 3958 * sin(119.75 + 131.849 * T) + 1962 * sin(L - F) + 318 * sin(53.09 + 479264.29 * T);
    for (const [d, m, mm, f, size] of MOON) sum += size * E ** Math.abs(m) * sin(d * D + m * M + mm * Mm + f * F);
    const sun = 280.46646 + 36000.76983 * T - 0.00569
      + (1.914602 - 0.004817 * T) * sin(M) + 0.019993 * sin(2 * M) + 0.000289 * sin(3 * M);
    return { T, sun: norm(sun), moon: norm(L + sum / 1e6), ayanamsa: 23.85709 + 1.396888 * T };
  }

  const elongation = (s) => norm(s.moon - s.sun);
  const measures = {
    tithi: { of: elongation, size: 12 },
    karana: { of: elongation, size: 6 },
    nakshatra: { of: (s) => norm(s.moon - s.ayanamsa), size: 360 / 27 },
    yoga: { of: (s) => norm(s.moon + s.sun - 2 * s.ayanamsa), size: 360 / 27 },
  };

  // What holds at a moment, and when it ends
  function holding(name, ms) {
    const { of, size } = measures[name];
    const start = of(sky(ms));
    const index = Math.floor(start / size);
    const left = size * (index + 1) - start;
    const gone = (t) => { const g = norm(of(sky(t)) - start); return g > 180 ? 0 : g; };
    let from = ms;
    let to = ms + 30 * 3600000;
    while (to - from > 1000) {
      const mid = (from + to) / 2;
      if (gone(mid) < left) from = mid; else to = mid;
    }
    return { index, end: to };
  }

  // Sunrise and sunset (upper edge, usual refraction) of a day given at 0h UTC
  function sunTimes(day) {
    const at = (side) => {
      let t = day + (12 - LON / 15) * 3600000;
      for (let i = 0; i < 4; i++) {
        const { T, sun } = sky(t);
        const tilt = 23.439291 - 0.0130042 * T;
        const ra = Math.atan2(cos(tilt) * sin(sun), cos(sun)) / rad;
        const dec = Math.asin(sin(tilt) * sin(sun));
        // How far the mean sun is from the true one, as an angle
        const equation = norm(280.46646 + 36000.76983 * T - 0.0057183 - ra + 180) - 180;
        const half = Math.acos((sin(-0.8333) - sin(LAT) * Math.sin(dec)) / (cos(LAT) * Math.cos(dec))) / rad;
        t = day + (12 - (LON + equation - side * half) / 15) * 3600000;
      }
      return t;
    };
    return { sunrise: at(-1), sunset: at(1) };
  }

  // The moment of new moon near a guess
  function newMoon(ms) {
    let t = ms;
    for (let i = 0; i < 8; i++) t -= ((norm(elongation(sky(t)) + 180) - 180) / 12.19075) * DAY;
    return t;
  }

  function lunarMonth(sunrise, day) {
    const before = newMoon(sunrise - (elongation(sky(sunrise)) / 12.19075) * DAY);
    const sign = (t) => { const s = sky(t); return Math.floor(norm(s.sun - s.ayanamsa) / 30); };
    const index = (sign(before) + 1) % 12;
    // A month in which the sun enters no new sign is a leap month
    const leap = sign(newMoon(before + 29.53 * DAY)) === sign(before);
    const waning = elongation(sky(sunrise)) >= 180;
    const name = MONTHS[index];
    const date = new Date(day);
    // The year turns with Chaitra's first tithi. When no sunrise falls in that
    // tithi, it turns on the day the tithi begins.
    const tomorrow = elongation(sky(sunrise + DAY));
    const turned = index === 11 && waning && tomorrow >= 12 && tomorrow < 180;
    const shaka = date.getUTCFullYear() - 78 - (index > 5 && date.getUTCMonth() < 6 && !turned ? 1 : 0);
    return {
      amanta: leap ? `${name} (Adhik)` : name,
      purnimanta: leap ? `${name} (Adhik)` : MONTHS[(index + (waning ? 1 : 0)) % 12],
      shaka,
      vikram: shaka + 135,
    };
  }

  // `ms` is any moment; the answer is for the date it has in India.
  function panchang(ms) {
    const day = Math.floor((ms + IST) / DAY) * DAY;
    const weekday = new Date(day).getUTCDay();
    const { sunrise, sunset } = sunTimes(day);
    const [tithi, nakshatra, yoga, karana] = ['tithi', 'nakshatra', 'yoga', 'karana'].map((n) => holding(n, sunrise));
    const daytime = sunset - sunrise;
    const part = (from, to, of) => [sunrise + (daytime * from) / of, sunrise + (daytime * to) / of];
    const k = karana.index;
    return {
      day,
      weekday,
      sunrise,
      sunset,
      tithi: { name: tithi.index === 14 ? 'Purnima' : tithi.index === 29 ? 'Amavasya' : TITHIS[tithi.index % 15], end: tithi.end, angle: elongation(sky(sunrise)) },
      paksha: tithi.index < 15 ? 'Shukla Paksha' : 'Krishna Paksha',
      nakshatra: { name: NAKSHATRAS[nakshatra.index], end: nakshatra.end },
      yoga: { name: YOGAS[yoga.index], end: yoga.end },
      karana: { name: { 0: 'Kimstughna', 57: 'Shakuni', 58: 'Chatushpada', 59: 'Naga' }[k] ?? KARANAS[(k - 1) % 7], end: karana.end },
      month: lunarMonth(sunrise, day),
      // The 8th of the day's 15 muhurtas; Wednesday has none
      abhijit: weekday === 3 ? null : part(7, 8, 15),
      rahu: part(RAHU[weekday] - 1, RAHU[weekday], 8),
    };
  }

  root.panchang = panchang;
})(globalThis);
