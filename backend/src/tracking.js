import { asObject, isUuid } from './input.js';

const STEPS = ['paid', 'energizing', 'dispatched', 'delivered'];
const BAD_LINK = 'This tracking link is not valid.';

// When each step was first reached. Moving an order back drops the steps after it.
function history(events) {
  const reached = new Map();
  for (const { new_status: status, created_at: at } of events) {
    const step = STEPS.indexOf(status);
    if (step < 0) continue;
    for (const later of STEPS.slice(step + 1)) reached.delete(later);
    if (!reached.has(status)) reached.set(status, at);
  }
  return STEPS.filter((s) => reached.has(s)).map((status) => ({ status, at: reached.get(status) }));
}

// What the buyer may see: nothing that says who they are or where they live.
async function findOrder(pool, token) {
  const { rows: [order] } = await pool.query(
    `SELECT id, receipt, status, amount_paise, created_at, paid_at, tracking_number, courier,
            (SELECT coalesce(sum(refunded_paise), 0) FROM payments p WHERE p.order_id = orders.id)::float8 / 100 AS refunded
       FROM orders WHERE track_token = $1 AND status <> 'cancelled'`,
    [token],
  );
  if (!order) return null;
  const [items, events] = await Promise.all([
    pool.query(
      `SELECT product_id, name, variant, qty, unit_price_paise,
              EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = i.order_id AND r.product_id = i.product_id) AS reviewed
         FROM order_items i WHERE order_id = $1 ORDER BY position`,
      [order.id],
    ),
    pool.query('SELECT new_status, created_at FROM order_events WHERE order_id = $1 ORDER BY id', [order.id]),
  ]);
  return {
    receipt: order.receipt,
    status: order.status,
    amount: order.amount_paise / 100,
    refunded: order.refunded,
    created_at: order.created_at,
    paid_at: order.paid_at,
    items: items.rows.map((i) => ({
      product_id: i.product_id, name: i.name, variant: i.variant, qty: i.qty, price: i.unit_price_paise / 100, reviewed: i.reviewed,
    })),
    tracking_number: order.tracking_number,
    courier: order.courier,
    history: history(events.rows),
  };
}

// A POST, so the token never appears in an address or a log.
export function trackingRoutes(app, { pool }) {
  app.post('/api/v1/orders/track', {
    config: { rateLimit: { max: 60, timeWindow: '10 minutes' } },
    onRequest: async (request, reply) => { reply.header('cache-control', 'no-store'); },
  }, async (request, reply) => {
    const { token } = asObject(request.body);
    const order = isUuid(token) ? await findOrder(pool, token) : null;
    if (!order) return reply.code(404).send({ error: BAD_LINK });
    return order;
  });
}
