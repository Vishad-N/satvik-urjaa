import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.js';
import { createEmailWorker } from '../src/email-worker.js';
import { openAdmin } from './admin-shop.js';
import { config, customer } from './shop.js';

const settings = { ...config, buyerSiteUrl: 'https://shop.example' };
let shop;
let owner;
before(async () => {
  shop = await openAdmin({ config: settings });
  owner = await shop.user('owner');
});
after(() => shop.close());

async function paidOrder(changes) {
  const { payment } = await shop.placeOrder(changes);
  const res = await shop.verify(payment);
  return { payment, res, row: await shop.orderRow(payment.order_id) };
}
const emails = (orderId) => shop.rows(
  "SELECT * FROM email_queue WHERE dedupe_key LIKE 'order-' || $1 || '-buyer-%' ORDER BY id", [orderId],
);
const move = async (row, from, status, extra) => {
  const res = await shop.call('PATCH', `/orders/${row.id}`, { as: owner, body: { from, status, ...extra } });
  assert.equal(res.statusCode, 200, res.body);
};

test('buyers are emailed only with an https SITE_URL and NOTIFY_FROM', () => {
  const load = (env) => loadConfig({ DATABASE_URL: 'x', ...env }).buyerSiteUrl;
  const from = 'Shop <orders@shop.example>';
  assert.equal(load({ SITE_URL: 'https://shop.example/', NOTIFY_FROM: from }), 'https://shop.example');
  assert.equal(load({ SITE_URL: 'https://shop.example' }), '');
  assert.equal(load({ NOTIFY_FROM: from }), '');
  for (const SITE_URL of ['http://shop.example', 'shop.example', 'https://shop.example/shop', 'https://shop.example/?a=1', 'https://u@shop.example']) {
    assert.throws(() => load({ SITE_URL, NOTIFY_FROM: from }), /SITE_URL/, SITE_URL);
  }
});

test('one email after payment, however often it is confirmed, to the buyer', async () => {
  const { payment, row } = await paidOrder();
  await shop.verify(payment);
  await shop.webhook('order.paid', payment);
  await shop.webhook('order.paid', payment);
  const [mail, ...more] = await emails(row.id);
  assert.equal(more.length, 0);
  assert.equal(mail.recipient, customer.email);
  assert.equal(mail.reply_to, config.notifyEmail);
  for (const part of [row.receipt, `Rs ${row.amount_paise / 100}`, shop.product.name, `https://shop.example/track.html#${row.track_token}`]) {
    assert.ok(mail.body.includes(part), part);
  }

  const sent = [];
  const log = { info() {}, warn() {}, error() {} };
  await createEmailWorker({ pool: shop.pool, config: settings, log, send: async (m) => sent.push(m) }).runOnce();
  assert.deepEqual(sent.map((m) => m.to).sort(), [customer.email, config.notifyEmail]);
});

test('one email when the order is first dispatched', async () => {
  const { row } = await paidOrder();
  await move(row, 'paid', 'energizing');
  await move(row, 'energizing', 'dispatched', { courier: 'India Post', tracking_number: 'EE1' });
  await move(row, 'dispatched', 'energizing');
  await move(row, 'energizing', 'dispatched');
  const all = await emails(row.id);
  assert.deepEqual(all.map((m) => m.dedupe_key), [`order-${row.id}-buyer-paid`, `order-${row.id}-buyer-dispatched`]);
  for (const part of ['India Post', 'EE1', row.track_token]) assert.ok(all[1].body.includes(part), part);

  const late = (await paidOrder()).row;
  await move(late, 'paid', 'delivered');
  await move(late, 'delivered', 'dispatched');
  assert.equal((await emails(late.id)).length, 1);
});

test('no buyer email without the settings or a valid address', async () => {
  const bad = (await paidOrder({ customer: { ...customer, email: 'not an address' } })).row;
  assert.equal((await emails(bad.id)).length, 0);
  settings.buyerSiteUrl = '';
  const off = (await paidOrder()).row;
  await move(off, 'paid', 'dispatched');
  settings.buyerSiteUrl = 'https://shop.example';
  assert.equal((await emails(off.id)).length, 0);
  assert.equal(off.status, 'paid');
});

test('a buyer email that cannot be queued never loses the payment or the status change', async () => {
  await shop.pool.query(`
    CREATE FUNCTION no_buyer_mail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no'; END $$;
    CREATE TRIGGER no_buyer_mail BEFORE INSERT ON email_queue FOR EACH ROW WHEN (NEW.recipient IS NOT NULL)
      EXECUTE FUNCTION no_buyer_mail();`);
  const { res, row } = await paidOrder();
  assert.equal(res.json().track_token, row.track_token);
  assert.equal(row.status, 'paid');
  assert.deepEqual(await shop.paidCounts(row.razorpay_order_id), { events: 1, emails: 1 });
  await move(row, 'paid', 'dispatched');
  assert.equal((await shop.orderRow(row.razorpay_order_id)).status, 'dispatched');
  assert.equal((await emails(row.id)).length, 0);
  await shop.pool.query('DROP TRIGGER no_buyer_mail ON email_queue; DROP FUNCTION no_buyer_mail();');
});
