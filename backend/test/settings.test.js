import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.js';
import { createResendSender } from '../src/email.js';
import { createEmailWorker } from '../src/email-worker.js';
import { createRazorpay } from '../src/razorpay.js';
import { decrypt, encrypt, loadSettings, startSettings } from '../src/settings.js';
import { openAdmin, PASSWORD } from './admin-shop.js';
import { sign } from './shop.js';

const SETTINGS_KEY = randomBytes(32);
// Built in pieces so secret scanners do not take these for real keys.
const LIVE_ID = ['rzp', 'live', 'FakeKey12345'].join('_');
const KEYS = {
  RAZORPAY_KEY_ID: 'rzp_test_FakeKey12345',
  RAZORPAY_KEY_SECRET: 'fake-panel-key-secret',
  RAZORPAY_WEBHOOK_SECRET: 'fake-panel-hook-secret',
  RESEND_API_KEY: ['re', 'FakeResend_12345'].join('_'),
  NOTIFY_EMAIL: 'orders@shop.example',
  NOTIFY_FROM: 'Shop <hello@shop.example>',
};
const SECRETS = [KEYS.RAZORPAY_KEY_SECRET, KEYS.RAZORPAY_WEBHOOK_SECRET, KEYS.RESEND_API_KEY];
const quiet = { info() {}, warn() {}, error() {} };

// A shop whose server has no keys at all, as on a new machine.
const bare = (more) => ({ settingsKey: SETTINGS_KEY, siteUrl: 'https://shop.example', buyerSiteUrl: '', ...more });

async function open(config, more = {}) {
  const sent = [];
  const checked = [];
  const state = { refuse: null, sendFail: null };
  const shop = await openAdmin({ config, sendEmail: async (mail) => {
    if (state.sendFail) throw state.sendFail;
    sent.push(mail);
  }, ...more });
  shop.razorpay.checkKeys = async (keys) => {
    checked.push(keys);
    if (state.refuse) throw state.refuse;
  };
  const owner = await shop.user('owner');
  const get = async () => (await shop.call('GET', '/settings', { as: owner })).json();
  const put = (values, password = PASSWORD) => shop.call('PUT', '/settings', { as: owner, body: { password, values } });
  const stored = () => shop.rows('SELECT name, value, hint FROM app_settings ORDER BY name');
  return { ...shop, config, sent, checked, state, owner, get, put, stored };
}
const states = (body) => Object.fromEntries(body.settings.map((s) => [s.name, s.state]));

let shop;
before(async () => { shop = await open(bare()); });
after(() => shop.close());

test('only an owner can see or change the keys', async () => {
  const staff = await shop.user('staff');
  for (const [method, url] of [['GET', '/settings'], ['PUT', '/settings'], ['POST', '/settings/test-email']]) {
    assert.equal((await shop.call(method, url, { as: staff })).statusCode, 403, url);
    assert.equal((await shop.call(method, url)).statusCode, 401, url);
  }
});

test('a wrong password or a bad value saves nothing', async () => {
  for (const password of ['not the password', '', undefined]) {
    const res = await shop.call('PUT', '/settings', { as: shop.owner, body: { password, values: { NOTIFY_EMAIL: 'a@b.example' } } });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error, 'Your current password is not right.');
  }
  const bad = [
    {}, [], null, { SITE_URL: 'https://x.example' }, { toString: null }, { RAZORPAY_KEY_ID: KEYS.RAZORPAY_KEY_ID },
    { RAZORPAY_KEY_SECRET: KEYS.RAZORPAY_KEY_SECRET }, { RAZORPAY_KEY_ID: null },
    { RAZORPAY_KEY_ID: null, RAZORPAY_KEY_SECRET: KEYS.RAZORPAY_KEY_SECRET },
    { RAZORPAY_KEY_ID: 'rzp_fake', RAZORPAY_KEY_SECRET: KEYS.RAZORPAY_KEY_SECRET },
    { RAZORPAY_WEBHOOK_SECRET: 'short' }, { RAZORPAY_WEBHOOK_SECRET: 'has a space in it' },
    { RESEND_API_KEY: 'not-a-resend-key' }, { RESEND_API_KEY: 5 }, { NOTIFY_EMAIL: 'nobody' }, { NOTIFY_EMAIL: '' },
    { NOTIFY_FROM: 'Shop <nobody>' }, { NOTIFY_FROM: 'Sh"op <a@b.example>' }, { NOTIFY_FROM: 'Shop <a@b.example>\nBcc: x@y.example' },
  ];
  for (const values of bad) {
    const res = await shop.put(values);
    assert.equal(res.statusCode, 400, JSON.stringify(values));
  }
  assert.deepEqual(await shop.stored(), []);
  assert.equal(shop.checked.length, 0);
});

test('keys Razorpay refuses, or cannot check, are not saved', async () => {
  const pair = { RAZORPAY_KEY_ID: KEYS.RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET: KEYS.RAZORPAY_KEY_SECRET, NOTIFY_EMAIL: KEYS.NOTIFY_EMAIL };
  for (const [failure, status, text] of [
    [Object.assign(new Error('Authentication failed'), { status: 401 }), 400, 'Razorpay did not accept these keys. Nothing was saved.'],
    [Object.assign(new Error('Razorpay replied 500'), { status: 500 }), 502, 'Razorpay could not be reached to check the keys. Nothing was saved.'],
    [new TypeError('fetch failed'), 502, 'Razorpay could not be reached to check the keys. Nothing was saved.'],
  ]) {
    shop.state.refuse = failure;
    const res = await shop.put(pair);
    assert.equal(res.statusCode, status);
    assert.equal(res.json().error, text);
  }
  shop.state.refuse = null;
  assert.deepEqual(await shop.stored(), []);
});

test('saved keys work at once, and are stored encrypted', async () => {
  assert.equal((await shop.post('/api/v1/orders', shop.orderBody())).statusCode, 503);
  const sentByWorker = [];
  const worker = createEmailWorker({ pool: shop.pool, config: shop.config, log: quiet, send: async (m) => sentByWorker.push(m) });
  await shop.pool.query("INSERT INTO email_queue (dedupe_key, subject, body) VALUES ('waiting', 's', 'b')");
  await worker.runOnce();
  assert.equal(sentByWorker.length, 0);

  const res = await shop.put(Object.fromEntries(Object.entries(KEYS).map(([name, value]) => [name, `  ${value} `])));
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(shop.checked.at(-1), { keyId: KEYS.RAZORPAY_KEY_ID, keySecret: KEYS.RAZORPAY_KEY_SECRET });
  const body = res.json();
  assert.deepEqual(new Set(Object.values(states(body))), new Set(['panel']));
  assert.equal(body.razorpayMode, 'test');
  assert.equal(body.buyerEmails, true);
  const hints = Object.fromEntries(body.settings.map((s) => [s.name, s.hint]));
  assert.equal(hints.RAZORPAY_KEY_SECRET, '••••cret');
  assert.equal(hints.NOTIFY_FROM, KEYS.NOTIFY_FROM);
  assert.equal(shop.config.buyerSiteUrl, 'https://shop.example');

  for (const row of await shop.stored()) {
    assert.ok(!row.value.includes(KEYS[row.name]) && !row.hint.includes(KEYS[row.name]), row.name);
    assert.ok(!Buffer.from(row.value.split('.').at(-1), 'base64').toString().includes(KEYS[row.name]), row.name);
    assert.equal(decrypt(SETTINGS_KEY, row.name, row.value), KEYS[row.name]);
  }

  const order = await shop.post('/api/v1/orders', shop.orderBody());
  assert.equal(order.statusCode, 200, order.body);
  assert.equal(order.json().key_id, KEYS.RAZORPAY_KEY_ID);
  const event = JSON.stringify({ event: 'payment.other' });
  const hook = await shop.post('/api/v1/webhooks/razorpay', event, {
    'x-razorpay-signature': sign(KEYS.RAZORPAY_WEBHOOK_SECRET, event),
  });
  assert.equal(hook.statusCode, 200);
  await worker.runOnce();
  assert.deepEqual(sentByWorker.map((m) => m.to), [KEYS.NOTIFY_EMAIL]);

  const audit = await shop.rows("SELECT target FROM admin_audit WHERE action = 'settings_changed'");
  assert.deepEqual(audit.map((a) => a.target).sort(), Object.keys(KEYS).map((n) => `settings:${n}`).sort());
  const everything = [res.body, (await shop.call('GET', '/settings', { as: shop.owner })).body, ...shop.logs, JSON.stringify(audit)].join('');
  for (const secret of [...SECRETS, PASSWORD, SETTINGS_KEY.toString('base64')]) assert.ok(!everything.includes(secret), secret);
});

test('the test email goes straight to the owner, with a new idempotency key each time', async () => {
  const test = () => shop.call('POST', '/settings/test-email', { as: shop.owner });
  assert.equal((await test()).statusCode, 200);
  assert.equal((await test()).statusCode, 200);
  assert.deepEqual(shop.sent.map((m) => m.to), [KEYS.NOTIFY_EMAIL, KEYS.NOTIFY_EMAIL]);
  assert.notEqual(shop.sent[0].id, shop.sent[1].id);
  shop.state.sendFail = Object.assign(new Error('Resend replied 403'), { status: 403 });
  let res = await test();
  assert.equal(res.statusCode, 502);
  assert.match(res.json().error, /status 403/);
  shop.state.sendFail = new Error(`cannot send with ${KEYS.RESEND_API_KEY}`);
  res = await test();
  assert.equal(res.statusCode, 502);
  assert.ok(![res.body, ...shop.logs].join('').includes(KEYS.RESEND_API_KEY));
  shop.state.sendFail = null;
  const [{ n }] = await shop.rows("SELECT count(*)::int AS n FROM admin_audit WHERE action = 'settings_test_email'");
  assert.equal(n, 4);
});

test('a live key shows as live mode', async () => {
  const res = await shop.put({ RAZORPAY_KEY_ID: LIVE_ID, RAZORPAY_KEY_SECRET: KEYS.RAZORPAY_KEY_SECRET });
  assert.equal(res.json().razorpayMode, 'live');
});

test('swapped rows cannot be read; the shop still works', async () => {
  const [a, b] = await shop.rows(
    "SELECT name, value FROM app_settings WHERE name IN ('NOTIFY_EMAIL', 'RAZORPAY_WEBHOOK_SECRET') ORDER BY name",
  );
  const swap = (name, value) => shop.pool.query('UPDATE app_settings SET value = $2 WHERE name = $1', [name, value]);
  await swap(a.name, b.value);
  await swap(b.name, a.value);
  const body = await shop.get();
  assert.equal(states(body).NOTIFY_EMAIL, 'unreadable');
  assert.equal(states(body).RAZORPAY_WEBHOOK_SECRET, 'unreadable');
  assert.equal(states(body).RESEND_API_KEY, 'panel');
  assert.ok(!shop.config.notifyEmail && !shop.config.razorpayWebhookSecret);
  await swap(a.name, a.value);
  await swap(b.name, b.value);
});

test('removing a saved value goes back to the environment', async () => {
  const env = await open(bare({
    razorpayKeyId: 'rzp_test_FromServer99', razorpayKeySecret: 'fake-server-secret', notifyEmail: 'server@shop.example',
  }));
  assert.equal(states(await env.get()).NOTIFY_EMAIL, 'server');
  await env.put(KEYS);
  assert.equal(env.config.razorpayKeyId, KEYS.RAZORPAY_KEY_ID);
  assert.equal(env.config.buyerSiteUrl, 'https://shop.example');

  const res = await env.put(Object.fromEntries(Object.keys(KEYS).map((name) => [name, null])));
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(states(res.json()), {
    RAZORPAY_KEY_ID: 'server', RAZORPAY_KEY_SECRET: 'server', RAZORPAY_WEBHOOK_SECRET: 'none',
    RESEND_API_KEY: 'none', NOTIFY_EMAIL: 'server', NOTIFY_FROM: 'none',
  });
  assert.equal(env.config.razorpayKeyId, 'rzp_test_FromServer99');
  assert.equal(env.config.razorpayKeySecret, 'fake-server-secret');
  assert.equal(env.config.notifyEmail, 'server@shop.example');
  assert.equal(env.config.buyerSiteUrl, '');
  assert.deepEqual(await env.stored(), []);

  // A server rebuilt with another key: the saved rows cannot be read.
  await env.put(KEYS);
  const rebuilt = bare({ settingsKey: randomBytes(32), razorpayKeyId: 'rzp_test_FromServer99', razorpayKeySecret: 'fake-server-secret' });
  const warnings = [];
  await startSettings({ pool: env.pool, config: rebuilt, log: { warn: (details) => warnings.push(details) } });
  assert.equal(rebuilt.razorpayKeyId, 'rzp_test_FromServer99');
  assert.equal(rebuilt.razorpayKeySecret, 'fake-server-secret');
  assert.deepEqual(warnings.map((w) => w.setting).sort(), Object.keys(KEYS).sort());
  assert.ok(!JSON.stringify(warnings).includes('fake-panel'));
  await env.close();
});

test('startup applies what is saved, and a failed read does not stop it', async () => {
  const config = bare();
  await loadSettings({ pool: shop.pool, config, log: quiet });
  assert.equal(config.resendApiKey, KEYS.RESEND_API_KEY);
  const warnings = [];
  let fails = 1;
  const flaky = { query: (...args) => (fails-- > 0 ? Promise.reject(new Error('not ready')) : shop.pool.query(...args)) };
  const later = bare();
  await startSettings({ pool: flaky, config: later, log: { warn: () => warnings.push(1) } }, 10);
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal(warnings.length, 1);
  assert.equal(later.resendApiKey, KEYS.RESEND_API_KEY);
});

test('without SETTINGS_KEY nothing can be saved and the rest works', async () => {
  const none = await open({ notifyEmail: 'server@shop.example', resendApiKey: 'fake-resend-key' });
  const body = await none.get();
  assert.equal(body.available, false);
  assert.equal(states(body).RESEND_API_KEY, 'server');
  const res = await none.put({ NOTIFY_EMAIL: 'a@b.example' });
  assert.equal(res.statusCode, 503);
  assert.match(res.json().error, /SETTINGS_KEY/);
  assert.equal((await none.call('GET', '/summary', { as: none.owner })).statusCode, 200);
  await none.close();
});

test('SETTINGS_KEY must be 32 bytes in base64', () => {
  const load = (value) => loadConfig({ DATABASE_URL: 'x', SETTINGS_KEY: value }).settingsKey;
  assert.equal(load(undefined), null);
  assert.equal(load(''), null);
  assert.deepEqual(load(SETTINGS_KEY.toString('base64')), SETTINGS_KEY);
  for (const value of ['short', randomBytes(31).toString('base64'), randomBytes(33).toString('base64'), `${'!'.repeat(43)}=`]) {
    assert.throws(() => load(value), /SETTINGS_KEY/, value);
  }
  assert.notEqual(encrypt(SETTINGS_KEY, 'NOTIFY_EMAIL', 'a'), encrypt(SETTINGS_KEY, 'NOTIFY_EMAIL', 'a'));
});

test('Razorpay and Resend are called with the keys as they are now', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, auth: options.headers.authorization, body: options.body });
    return Response.json({ id: 'x' });
  });
  const config = { razorpayKeyId: 'a', razorpayKeySecret: 'b', resendApiKey: 'one', notifyFrom: 'a@shop.example' };
  const razorpay = createRazorpay(config);
  const send = createResendSender(config);
  Object.assign(config, { razorpayKeyId: 'c', razorpayKeySecret: 'd', resendApiKey: 'two', notifyFrom: 'b@shop.example' });
  const basic = (pair) => `Basic ${Buffer.from(pair).toString('base64')}`;
  await razorpay.createOrder({ amount: 1 });
  await razorpay.checkKeys({ keyId: 'e', keySecret: 'f' });
  await send({ id: '1', to: 'c@shop.example', subject: 's', body: 'b' });
  assert.deepEqual(calls.map((c) => c.auth), [basic('c:d'), basic('e:f'), 'Bearer two']);
  assert.equal(calls[1].url, 'https://api.razorpay.com/v1/payments?count=1');
  assert.equal(JSON.parse(calls[2].body).from, 'b@shop.example');
});
