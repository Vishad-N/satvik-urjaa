import { audit, invalid } from './http.js';
import { ITEMS_SUMMARY } from './orders.js';

const COLUMNS = ['receipt', 'status', 'paid_at_india', 'amount', 'refunded', 'name', 'phone', 'email', 'address',
  'city', 'state', 'pincode', 'gotra', 'items', 'tracking_number', 'courier'];

// Spreadsheets run a cell that starts with these as a formula.
const cell = (value) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

function readDay(value) {
  if (value === undefined || value === '') return null;
  const day = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(day.getTime()) || !day.toISOString().startsWith(value)) {
    throw invalid('Dates must be written as YYYY-MM-DD.');
  }
  return value;
}

export function csvRoute(scope, { pool }) {
  scope.get('/orders.csv', { config: { staff: true } }, async (request, reply) => {
    const { rows } = await pool.query(
      `SELECT o.receipt, o.status, to_char(o.paid_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') AS paid_at_india,
              o.amount_paise / 100.0::float8 AS amount,
              (SELECT coalesce(sum(refunded_paise), 0) FROM payments p WHERE p.order_id = o.id)::float8 / 100 AS refunded,
              o.customer_name AS name, o.phone, o.email, o.address, o.city, o.state, o.pincode, o.gotra,
              ${ITEMS_SUMMARY} AS items, o.tracking_number, o.courier
         FROM orders o
        WHERE o.paid_at IS NOT NULL
          AND ($1::date IS NULL OR o.paid_at >= $1::date::timestamp AT TIME ZONE 'Asia/Kolkata')
          AND ($2::date IS NULL OR o.paid_at < ($2::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')
        ORDER BY o.paid_at, o.id`,
      [readDay(request.query.from), readDay(request.query.to)],
    );
    await audit(pool, request.admin.id, 'orders_exported');
    reply.type('text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="orders.csv"');
    const lines = [COLUMNS, ...rows.map((row) => COLUMNS.map((c) => row[c]))];
    return `\ufeff${lines.map((l) => l.map(cell).join(',')).join('\r\n')}\r\n`;
  });
}
