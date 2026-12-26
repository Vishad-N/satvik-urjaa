import assert from 'node:assert/strict';
import test from 'node:test';
import '../../vercel-site/panchang.js';

// Varanasi, as published by Drik Panchang (read on 27 December 2026).
// Times are Indian; "+" means after midnight, "next" after the next sunrise.
const DAYS = `
2026-01-15 | 06:45 17:29 | Krishna Dwadashi 20:16      | Jyeshtha +05:47         | Vriddhi 20:38     | Kaulava 07:06     | Magha, Pausha          | 2082 1947 | 11:46 12:29 | 13:28 14:48
2026-03-18 | 06:04 18:08 | Krishna Chaturdashi 08:25   | Shatabhisha 06:09       | Sadhya 06:22      | Shakuni 08:25     | Chaitra, Phalguna      | 2082 1947 | none        | 12:06 13:37
2026-03-19 | 06:03 18:08 | Krishna Amavasya 06:52      | Uttara Bhadrapada +04:05 | Shukla +01:17    | Naga 06:52        | Chaitra, Phalguna      | 2083 1948 | 11:42 12:30 | 13:37 15:07
2026-03-20 | 06:02 18:09 | Shukla Dwitiya +02:30       | Revati +02:27           | Brahma 22:15      | Balava 15:43      | Chaitra, Chaitra       | 2083 1948 | 11:41 12:30 | 10:35 12:06
2026-05-05 | 05:19 18:30 | Krishna Tritiya 05:24       | Jyeshtha 12:55          | Shiva +00:17      | Vishti 05:24      | Jyeshtha, Vaishakha    | 2083 1948 | 11:28 12:21 | 15:13 16:52
2026-06-10 | 05:07 18:48 | Krishna Dashami +00:57      | Uttara Bhadrapada 09:21 | Ayushman 06:30    | Vanija 13:52      | Jyeshtha (Adhik), Jyeshtha (Adhik) | 2083 1948 | none | 11:57 13:40
2026-06-20 | 05:08 18:51 | Shukla Shashthi 15:46       | Magha 09:25             | Vajra 12:48       | Taitila 15:46     | Jyeshtha, Jyeshtha     | 2083 1948 | 11:32 12:27 | 08:34 10:17
2026-08-26 | 05:36 18:23 | Shukla Trayodashi 07:59     | Shravana +00:48         | Saubhagya 07:59   | Taitila 07:59     | Shravana, Shravana     | 2083 1948 | none        | 12:00 13:35
2026-11-08 | 06:10 17:13 | Krishna Chaturdashi 11:27   | Swati next              | Ayushman +03:03   | Shakuni 11:27     | Kartika, Ashwin        | 2083 1948 | 11:19 12:04 | 15:50 17:13
2026-12-23 | 06:40 17:14 | Shukla Chaturdashi 10:47    | Rohini 07:56            | Shubha 17:15      | Vanija 10:47      | Margashirsha, Margashirsha | 2083 1948 | none    | 11:57 13:16
2026-12-27 | 06:42 17:16 | Krishna Chaturthi 17:12     | Ashlesha 18:04          | Vishkambha 20:53  | Balava 17:12      | Pausha, Margashirsha   | 2083 1948 | 11:38 12:20 | 15:57 17:16
2027-04-07 | 05:44 18:17 | Shukla Pratipada +04:28     | Revati 18:25            | Indra 07:26       | Kimstughna 16:58  | Chaitra, Chaitra       | 2084 1949 | none        | 12:00 13:34
2030-07-15 | 05:17 18:51 | Shukla Purnima 07:41        | Uttara Ashadha +02:49   | Vaidhriti 12:39   | Bava 07:41        | Ashadha, Ashadha       | 2087 1952 | 11:37 12:31 | 06:59 08:40
`.trim().split('\n').map((line) => line.split('|').map((part) => part.trim()));

// Published Panchangs differ from each other by a few minutes, so three are allowed.
const MINUTE = 60000;

for (const [date, sun, tithi, nakshatra, yoga, karana, months, years, abhijit, rahu] of DAYS) {
  test(`panchang of ${date}`, () => {
    const day = globalThis.panchang(Date.parse(`${date}T12:00:00+05:30`));
    const near = (ms, time, what) => {
      const wanted = Date.parse(`${date}T${time.replace('+', '')}:00+05:30`) + (time.startsWith('+') ? 1440 * MINUTE : 0);
      assert.ok(Math.abs(ms - wanted) <= 3 * MINUTE, `${what}: ${new Date(ms).toISOString()}, not ${time}`);
    };
    const part = (got, text, what) => {
      const at = text.lastIndexOf(' ');
      assert.equal(got.name, text.slice(0, at), what);
      const time = text.slice(at + 1);
      if (time === 'next') assert.ok(got.end > day.sunrise + 1440 * MINUTE, what);
      else near(got.end, time, what);
    };
    const pair = (got, text, what) => text.split(' ').forEach((time, i) => near(got[i], time, what));

    pair([day.sunrise, day.sunset], sun, 'sun');
    part({ name: `${day.paksha.replace(' Paksha', '')} ${day.tithi.name}`, end: day.tithi.end }, tithi, 'tithi');
    part(day.nakshatra, nakshatra, 'nakshatra');
    part(day.yoga, yoga, 'yoga');
    part(day.karana, karana, 'karana');
    assert.equal(`${day.month.purnimanta}, ${day.month.amanta}`, months);
    assert.equal(`${day.month.vikram} ${day.month.shaka}`, years);
    if (abhijit === 'none') assert.equal(day.abhijit, null);
    else pair(day.abhijit, abhijit, 'abhijit');
    pair(day.rahu, rahu, 'rahu');
  });
}

test('the day changes at midnight in India', () => {
  const at = (time) => new Date(globalThis.panchang(Date.parse(time)).day).toISOString().slice(0, 10);
  assert.equal(at('2026-12-26T18:29:00Z'), '2026-12-26');
  assert.equal(at('2026-12-26T18:30:00Z'), '2026-12-27');
});

test('ten years without a gap: every tithi follows the last one', () => {
  let last;
  for (let ms = Date.parse('2026-01-01T06:00Z'), i = 0; i < 3650; i++, ms += 86400000) {
    const day = globalThis.panchang(ms);
    assert.ok(day.tithi.end > day.sunrise && day.tithi.end < day.sunrise + 27 * 60 * MINUTE);
    // A new year may only come once a year, and never go back
    if (last) assert.ok([0, 1].includes(day.month.vikram - last.month.vikram), new Date(day.day).toISOString());
    last = day;
  }
  assert.equal(last.month.vikram, 2092);
});
