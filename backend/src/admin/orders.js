import { queueBuyerEmail } from '../buyer-email.js';
import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { setStatus } from '../payments.js';
import { audit, conflict, idParam, invalid, line, notFound, oneOf } from './http.js';

const STATUSES = ['created', 'paid', 'energizing', 'dispatched', 'delivered', 'cancelled', 'refunded'];
// An admin can move an order among these only, in either direction.
const FULFILMENT = ['paid', 'energizing', 'dispatched', 'delivered'];
const PAGE = 50;

export const ITEMS_SUMMARY = `
  (SELECT string_agg(i.name || CASE WHEN i.variant = '' THEN '' ELSE ' (' || i.variant || ')' END || ' x' || i.qty,
                     '; ' ORDER BY i.position)
     FROM order_items i WHERE i.order_id = o.id)`;

export const readBefore = (value) => {
  if (value === undefined || value === '') return null;
  if (!/^\d{1,15}$/.test(value)) throw invalid('That page does not exist.');
  return Number(value);
};

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

async function listOrders(pool, query) {
  const status = query.status ? oneOf(query.status, STATUSES, 'Status') : null;
  const q = line(query.q, 'Search', 100);
  // Phone numbers are saved without spaces or dashes.
  const phone = /^[+\d\s-]+$/.test(q) ? q.replace(/[\s-]/g, '') : q;
  const { rows } = await pool.query(
    `SELECT o.id, o.receipt, o.status, o.amount_paise, o.customer_name, o.phone, o.city, o.created_at, o.paid_at,
            o.tracking_number, ${ITEMS_SUMMARY} AS items
       FROM orders o
      WHERE CASE WHEN $1::text IS NULL THEN o.status NOT IN ('created', 'cancelled') ELSE o.status = $1 END
        AND ($2::text IS NULL OR o.receipt ILIKE $2 OR o.customer_name ILIKE $2 OR o.phone ILIKE $3)
        AND ($4::bigint IS NULL OR o.id < $4)
      ORDER BY o.id DESC LIMIT ${PAGE + 1}`,
    [status, q ? `%${escapeLike(q)}%` : null, q ? `%${escapeLike(phone)}%` : null, readBefore(query.before)],
  );
  const orders = rows.slice(0, PAGE).map(({ id, amount_paise, ...o }) => ({ id: Number(id), ...o, amount: amount_paise / 100 }));
  return { orders, next: rows.length > PAGE ? orders.at(-1).id : null };
}

async function orderDetail(db, id) {
  const { rows: [order] } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (!order) throw notFound();
  const [items, payments, events] = await Promise.all([
    db.query('SELECT product_id, name, variant, unit_price_paise, qty FROM order_items WHERE order_id = $1 ORDER BY position', [id]),
    db.query('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at, razorpay_payment_id', [id]),
    db.query(
      `SELECT e.old_status, e.new_status, e.created_at,
              CASE WHEN e.actor LIKE 'admin:%' THEN coalesce(u.name, 'admin') ELSE e.actor END AS actor
         FROM order_events e LEFT JOIN admin_users u ON e.actor = 'admin:' || u.id
        WHERE e.order_id = $1 ORDER BY e.id`,
      [id],
    ),
  ]);
  const { amount_paise, ...fields } = order;
  return {
    ...fields,
    id: Number(order.id),
    amount: amount_paise / 100,
    items: items.rows.map(({ unit_price_paise, ...i }) => ({ ...i, price: unit_price_paise / 100 })),
    payments: payments.rows.map((p) => ({
      id: p.razorpay_payment_id, amount: p.amount_paise / 100, refunded: p.refunded_paise / 100, method: p.method,
      status: p.status, refund_requested_at: p.refund_requested_at, created_at: p.created_at,
    })),
    events: events.rows,
  };
}

export function orderAdminRoutes(scope, { pool, config }) {
  const staff = { config: { staff: true } };

  scope.get('/orders', staff, async (request) => listOrders(pool, request.query));

  scope.get('/orders/:id', staff, async (request) => ({ order: await orderDetail(pool, idParam(request)) }));

  scope.patch('/orders/:id', staff, async (request) => {
    const id = idParam(request);
    const body = asObject(request.body);
    const from = oneOf(body.from, FULFILMENT, 'The current status');
    const status = oneOf(body.status, FULFILMENT, 'The new status');
    const tracking = body.tracking_number === undefined ? undefined : line(body.tracking_number, 'Tracking number', 100);
    const courier = body.courier === undefined ? undefined : line(body.courier, 'Courier', 100);

    await withTransaction(pool, async (client) => {
      const { rows: [order] } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
      if (!order) throw notFound();
      if (order.status !== from) throw conflict();
      const shipping = {
        tracking_number: tracking === undefined ? order.tracking_number : tracking || null,
        courier: courier === undefined ? order.courier : courier || null,
      };
      await client.query('UPDATE orders SET tracking_number = $2, courier = $3, updated_at = now() WHERE id = $1', [
        id, shipping.tracking_number, shipping.courier,
      ]);
      await setStatus(client, order, status, `admin:${request.admin.id}`);
      await audit(client, request.admin.id, 'order_changed', `order:${id}`);
      // Sent once only: the queue's key stops a second one.
      if (status === 'dispatched' && ['paid', 'energizing'].includes(from)) {
        await queueBuyerEmail(client, 'dispatched', { ...order, ...shipping }, { config, log: request.log });
      }
    });
    return { order: await orderDetail(pool, id) };
  });
}
