import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { openAdmin } from './admin-shop.js';
import { config, customer } from './shop.js';

let shop;
let owner;
let staff;
before(async () => {
  shop = await openAdmin();
  owner = await shop.user('owner');
  staff = await shop.user('staff');
});
beforeEach(() => { shop.razorpay.refundFail = null; });
after(() => shop.close());

async function paidOrder(changes) {
  const placed = await shop.placeOrder(changes);
  await shop.verify(placed.payment);
  const row = await shop.orderRow(placed.order.order_id);
  return { ...placed, id: Number(row.id), amount: row.amount_paise / 100, receipt: row.receipt };
}
const detail = async (id) => (await shop.call('GET', `/orders/${id}`, { as: staff })).json().order;
const patch = (id, body) => shop.call('PATCH', `/orders/${id}`, { as: staff, body });
const refund = (id, amount) => shop.call('POST', `/orders/${id}/refund`, { as: owner, body: { amount } });
const sent = (payment) => shop.razorpay.refunds.filter((r) => r.id === payment.id).length;
const rejection = (status) => Object.assign(new Error('The payment cannot be refunded'), { status });

test('the list leaves out unpaid orders and searches literally', async () => {
  const unpaid = await shop.placeOrder();
  const odd = await paidOrder({ customer: { ...customer, name: '100% Ravi_K' } });
  const other = await paidOrder();
  const list = async (query) => (await shop.call('GET', `/orders${query}`, { as: staff })).json();
  const ids = async (query) => (await list(query)).orders.map((o) => o.id);
  assert.deepEqual(await ids(''), [other.id, odd.id]);
  assert.equal((await ids('?status=created')).length, 1);
  assert.deepEqual(await ids(`?q=${encodeURIComponent('%')}`), [odd.id]);
  assert.deepEqual(await ids('?q=_'), [odd.id]);
  assert.deepEqual(await ids('?q=ravi'), [odd.id]);
  assert.deepEqual(await ids('?q=%5C'), []);
  assert.deepEqual(await ids(`?q=${other.receipt}`), [other.id]);
  assert.equal((await ids('?q=98765%2043210')).length, 2);
  assert.deepEqual(await ids(`?before=${other.id}`), [odd.id]);
  assert.equal((await shop.call('GET', '/orders?status=bogus', { as: staff })).statusCode, 400);
  const [row] = (await list('?q=ravi')).orders;
  assert.equal(row.amount, odd.amount);
  assert.match(row.items, / x2$/);
  assert.equal((await list('')).next, null);
  assert.equal((await shop.orderRow(unpaid.order.order_id)).status, 'created');
});

test('status moves among the four fulfilment steps only, from the status the admin saw', async () => {
  const { id, payment } = await paidOrder();
  const paidAt = (await detail(id)).paid_at;
  let res = await patch(id, { from: 'paid', status: 'dispatched', tracking_number: 'AB123', courier: 'DTDC' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().order.tracking_number, 'AB123');

  res = await patch(id, { from: 'paid', status: 'delivered' });
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().code, 'conflict');

  assert.equal((await patch(id, { from: 'dispatched', status: 'dispatched', tracking_number: 'CD456' })).statusCode, 200);
  assert.equal((await patch(id, { from: 'dispatched', status: 'paid' })).statusCode, 200);
  const order = await detail(id);
  assert.equal(order.paid_at, paidAt, 'a correction keeps the payment date');
  assert.equal(order.tracking_number, 'CD456');
  assert.equal(order.courier, 'DTDC');
  assert.equal(order.items.length, 1);
  assert.equal(order.payments[0].id, payment.id);
  assert.deepEqual(order.events.map((e) => e.actor), ['checkout', 'verify', ...Array(3).fill('Test staff 2')]);

  for (const status of ['created', 'cancelled', 'refunded', 'nonsense']) {
    assert.equal((await patch(id, { from: 'paid', status })).statusCode, 400, status);
    assert.equal((await patch(id, { from: status, status: 'paid' })).statusCode, 400, status);
  }
  const unpaid = await shop.placeOrder();
  const unpaidId = Number((await shop.orderRow(unpaid.order.order_id)).id);
  assert.equal((await patch(unpaidId, { from: 'paid', status: 'delivered' })).statusCode, 409);
  assert.equal((await patch(999999, { from: 'paid', status: 'delivered' })).statusCode, 404);
});

test('a refund is asked for once, and the order changes only when Razorpay says so', async () => {
  const { id, amount, payment } = await paidOrder();
  assert.equal((await refund(id, amount - 1)).statusCode, 409);
  assert.equal(sent(payment), 0);
  const results = await Promise.all([refund(id, amount), refund(id, amount)]);
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
  assert.equal(sent(payment), 1);
  assert.equal(shop.razorpay.refunds.at(-1).amount, payment.amount);
  let order = await detail(id);
  assert.equal(order.status, 'paid');
  assert.ok(order.payments[0].refund_requested_at);

  await shop.webhook('refund.processed', { ...payment, amount_refunded: payment.amount, status: 'refunded' });
  order = await detail(id);
  assert.equal(order.status, 'refunded');
  assert.equal(order.payments[0].refund_requested_at, null);
  assert.equal((await refund(id, amount)).statusCode, 409);
  assert.equal((await patch(id, { from: 'paid', status: 'delivered' })).statusCode, 409);
});

test('a rejected refund can be tried again; an unanswered one cannot', async () => {
  const { id, amount, payment } = await paidOrder();
  shop.razorpay.refundFail = rejection(400);
  const rejected = await refund(id, amount);
  assert.equal(rejected.statusCode, 502);
  assert.match(rejected.json().error, /nothing was refunded/);
  assert.equal((await detail(id)).payments[0].refund_requested_at, null);

  for (const failure of [rejection(500), new Error('The operation was aborted due to timeout')]) {
    await shop.pool.query('UPDATE payments SET refund_requested_at = NULL');
    shop.razorpay.refundFail = failure;
    const unknown = await refund(id, amount);
    assert.equal(unknown.statusCode, 202);
    assert.equal(unknown.json().pending, true);
    assert.ok((await detail(id)).payments[0].refund_requested_at);
    assert.equal((await refund(id, amount)).statusCode, 409);
  }
  assert.equal(sent(payment), 3);

  const body = JSON.stringify({ event: 'refund.failed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: payment.id } } } });
  assert.equal((await shop.webhook('refund.failed', payment, { raw: body })).statusCode, 200);
  assert.equal((await detail(id)).payments[0].refund_requested_at, null);
});

test('a refund needs exactly one captured payment, and only the rest of it', async () => {
  const none = await shop.placeOrder();
  assert.equal((await refund(Number((await shop.orderRow(none.order.order_id)).id), 1)).statusCode, 409);

  const { id, amount, payment } = await paidOrder();
  await shop.webhook('refund.processed', { ...payment, amount_refunded: 100 });
  assert.equal((await refund(id, amount)).statusCode, 409);
  assert.equal((await refund(id, amount - 1)).statusCode, 200);
  assert.equal(shop.razorpay.refunds.at(-1).amount, payment.amount - 100);

  const twice = await paidOrder();
  await shop.webhook('order.paid', { ...twice.payment, id: 'pay_second' });
  assert.equal((await refund(twice.id, twice.amount)).statusCode, 409);
  assert.equal(sent(twice.payment), 0);
});

test('the CSV cannot run formulas and uses India dates', async () => {
  const { id, receipt } = await paidOrder({
    customer: { ...customer, name: '=HYPERLINK("http://x")', city: '@cmd', state: '-2+3' },
  });
  await shop.pool.query("UPDATE orders SET paid_at = '2030-01-01T20:00:00Z' WHERE id = $1", [id]);
  const get = (query) => shop.call('GET', `/orders.csv${query}`, { as: owner });
  const res = await get('?from=2030-01-02&to=2030-01-02');
  assert.equal(res.headers['content-type'], 'text/csv; charset=utf-8');
  assert.match(res.headers['content-disposition'], /^attachment/);
  assert.deepEqual([...res.rawPayload.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const lines = res.body.trim().split('\r\n');
  assert.equal(lines.length, 2);
  for (const cell of [`"${receipt}"`, '"\'=HYPERLINK(""http://x"")"', '"\'+919876543210"', '"\'@cmd"', '"\'-2+3"', '"2030-01-02 01:30"']) {
    assert.ok(lines[1].includes(cell), cell);
  }
  assert.equal((await get('?from=2030-01-01&to=2030-01-01')).body.trim().split('\r\n').length, 1);
  assert.equal((await get('?from=2030-02-30')).statusCode, 400);
  await shop.pool.query('UPDATE orders SET paid_at = now() WHERE id = $1', [id]);
});

test('leads: list, mark, and delete with their email', async () => {
  const phone = '9876500000';
  await shop.post('/api/v1/leads', { type: 'consultation', name: 'Meera', phone });
  const { leads } = (await shop.call('GET', '/leads?status=new&type=consultation', { as: staff })).json();
  const [lead] = leads;
  const emails = async () => (await shop.rows('SELECT count(*)::int AS n FROM email_queue WHERE dedupe_key = $1', [`lead-${lead.id}`]))[0].n;
  assert.equal(await emails(), 1);
  const changed = await shop.call('PATCH', `/leads/${lead.id}`, { as: staff, body: { status: 'contacted', notes: 'called' } });
  assert.equal(changed.json().lead.status, 'contacted');
  assert.equal(changed.json().lead.notes, 'called');
  assert.equal((await shop.call('PATCH', `/leads/${lead.id}`, { as: staff, body: { status: 'x' } })).statusCode, 400);
  assert.equal((await shop.call('DELETE', `/leads/${lead.id}`, { as: staff })).statusCode, 403);
  assert.equal((await shop.call('DELETE', `/leads/${lead.id}`, { as: owner })).statusCode, 200);
  assert.equal(await emails(), 0);
  assert.equal((await shop.call('DELETE', `/leads/${lead.id}`, { as: owner })).statusCode, 404);
});

test('the summary counts money net of refunds', async () => {
  const before = (await shop.call('GET', '/summary', { as: staff })).json();
  const { amount, payment } = await paidOrder();
  await shop.webhook('refund.processed', { ...payment, amount_refunded: 100 });
  const after = (await shop.call('GET', '/summary', { as: staff })).json();
  assert.equal(after.paid_orders_30d, before.paid_orders_30d + 1);
  assert.equal(Math.round((after.revenue_30d - before.revenue_30d) * 100), amount * 100 - 100);
  assert.equal(after.orders.paid, before.orders.paid + 1);
  assert.equal(after.products, 14);
  assert.ok(after.unsent_emails > 0 && after.failed_emails === 0);
});

test('without Razorpay keys nothing is marked', async () => {
  const plain = await openAdmin({ config: { ...config, razorpayKeySecret: '' } });
  const user = await plain.user('owner');
  assert.equal((await plain.call('POST', '/orders/1/refund', { as: user, body: { amount: 1 } })).statusCode, 503);
  await plain.close();
});
