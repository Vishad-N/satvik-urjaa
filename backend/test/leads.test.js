import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createEmailWorker } from '../src/email-worker.js';
import { createResendSender } from '../src/email.js';
import { config, openShop } from './shop.js';

let shop;
before(async () => { shop = await openShop(); });
after(() => shop.close());
beforeEach(() => shop.pool.query('TRUNCATE email_queue, leads'));

const quiet = () => {
  const lines = [];
  return { lines, warn: (...a) => lines.push(['warn', ...a]), error: (...a) => lines.push(['error', ...a]) };
};
const queue = async (n) => {
  for (let i = 0; i < n; i++) {
    await shop.pool.query(`INSERT INTO email_queue (dedupe_key, subject, body) VALUES ($1, 's', 'b')`, [`k${i}`]);
  }
};
const mails = () => shop.rows(
  `SELECT attempts, sent_at, last_error, extract(epoch FROM next_attempt_at - now())::float AS wait FROM email_queue ORDER BY id`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a lead is stored and its email queued', async () => {
  const res = await shop.post('/api/v1/leads', {
    type: 'consultation', name: ' Asha ', phone: '98765 43210', email: 'asha@example.com', focus: 'Career', extra: 'x',
  });
  assert.deepEqual(res.json(), { ok: true });
  const [lead] = await shop.rows('SELECT * FROM leads');
  assert.equal(lead.name, 'Asha');
  assert.equal(lead.status, 'new');
  assert.equal(lead.birth, null);
  const [mail] = await shop.rows('SELECT * FROM email_queue');
  assert.equal(mail.dedupe_key, `lead-${lead.id}`);
  assert.equal(mail.recipient, null);
  assert.equal(mail.reply_to, 'asha@example.com');
  assert.equal(mail.subject, 'Consultation request: Asha');
  assert.equal(mail.body, 'Name: Asha\nPhone: 98765 43210\nEmail: asha@example.com\nFocus: Career');
});

test('invalid leads are refused with the old messages', async () => {
  const phone = 'Please enter a 10-digit mobile number.';
  for (const [body, error] of [
    [{ type: 'newsletter', email: 'no' }, 'Please check your email address.'],
    [{ type: 'kundli', phone: '123' }, phone],
    [{ type: 'toString', phone: '9876543210' }, phone],
    [{}, phone],
  ]) {
    const res = await shop.post('/api/v1/leads', body);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.json(), { error });
  }
  assert.equal((await shop.rows('SELECT 1 FROM leads')).length, 0);
});

test('the worker sends each email once, to the owner', async () => {
  await queue(3);
  const sent = [];
  const worker = createEmailWorker({ pool: shop.pool, config, log: quiet(), send: async (mail) => sent.push(mail) });
  await worker.runOnce();
  await worker.runOnce();
  assert.equal(sent.length, 3);
  assert.ok(sent.every((m) => m.to === config.notifyEmail));
  assert.ok((await mails()).every((m) => m.sent_at && m.attempts === 1 && !m.last_error));
});

test('a failed send is retried with growing delays and given up after 20', async () => {
  await queue(1);
  const log = quiet();
  let calls = 0;
  const worker = createEmailWorker({ pool: shop.pool, config, log, send: async () => { calls++; throw new Error('Resend replied 500'); } });
  const attempt = async (attemptsBefore) => {
    await shop.pool.query('UPDATE email_queue SET attempts = $1, next_attempt_at = now()', [attemptsBefore]);
    await worker.runOnce();
    return (await mails())[0];
  };
  let mail = await attempt(0);
  assert.equal(mail.last_error, 'Resend replied 500');
  assert.ok(mail.wait > 55 && mail.wait <= 60);
  await worker.runOnce();
  assert.equal(calls, 1);
  assert.ok((await attempt(1)).wait > 115);
  mail = await attempt(15);
  assert.ok(mail.wait > 21_500 && mail.wait <= 21_600);
  mail = await attempt(19);
  assert.equal(mail.attempts, 20);
  assert.ok(log.lines.some(([level]) => level === 'error'));
  calls = 0;
  await attempt(20);
  assert.equal(calls, 0);
});

test('two workers at once do not send an email twice', async () => {
  await queue(12);
  const sent = [];
  const send = async ({ id }) => { await sleep(5); sent.push(id); };
  const workers = [1, 2].map(() => createEmailWorker({ pool: shop.pool, config, log: quiet(), send }));
  await Promise.all(workers.map((w) => w.runOnce()));
  assert.equal(sent.length, 12);
  assert.equal(new Set(sent).size, 12);
});

test('stopping waits for the send in progress and starts no other', async () => {
  await queue(2);
  let started;
  const sending = new Promise((resolve) => { started = resolve; });
  const worker = createEmailWorker({
    pool: shop.pool, config, log: quiet(), intervalMs: 5,
    send: async () => { started(); await sleep(100); },
  });
  worker.start();
  // the worker's timer does not keep the process alive by itself
  const alive = setInterval(() => {}, 1000);
  await sending;
  await worker.stop();
  clearInterval(alive);
  const [first, second] = await mails();
  assert.ok(first.sent_at);
  assert.equal(second.attempts, 0);
});

test('without email settings the mail stays queued and one warning is logged', async () => {
  await queue(1);
  for (const missing of ['resendApiKey', 'notifyEmail']) {
    const log = quiet();
    const worker = createEmailWorker({ pool: shop.pool, config: { ...config, [missing]: '' }, log, send: async () => assert.fail('sent') });
    worker.start();
    await worker.runOnce();
    await worker.stop();
    assert.equal(log.lines.length, 1);
  }
  assert.equal((await mails())[0].attempts, 0);
});

test('the Resend sender sets the idempotency key and a time limit', async (t) => {
  let call;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    call = { url, options };
    return new Response('{}');
  });
  await createResendSender({ ...config, notifyFrom: 'Shop <a@example.com>' })({ id: '7', to: 'b@example.com', replyTo: null, subject: 's', body: 'b' });
  assert.equal(call.url, 'https://api.resend.com/emails');
  assert.equal(call.options.headers['idempotency-key'], 'email-7');
  assert.ok(call.options.signal);
  assert.deepEqual(JSON.parse(call.options.body), { from: 'Shop <a@example.com>', to: ['b@example.com'], subject: 's', text: 'b' });
});

test('a photo request keeps the number and the product', async () => {
  const res = await shop.post('/api/v1/leads', { type: 'photos', phone: '9876543210', product: 'Karungali Mala' });
  assert.equal(res.statusCode, 200);
  const [lead] = await shop.rows('SELECT type, phone, product FROM leads');
  assert.deepEqual(lead, { type: 'photos', phone: '9876543210', product: 'Karungali Mala' });
  const [mail] = await shop.rows('SELECT subject, body FROM email_queue');
  assert.equal(mail.subject, 'Photo/video request: Karungali Mala');
  assert.match(mail.body, /Phone: 9876543210\nProduct: Karungali Mala/);
  assert.equal((await shop.post('/api/v1/leads', { type: 'photos', phone: '98765' })).statusCode, 400);
});
