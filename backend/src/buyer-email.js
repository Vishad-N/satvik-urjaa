import { itemLine, queueEmail } from './email.js';
import { safeError } from './errors.js';
import { isEmail } from './input.js';

const MESSAGES = {
  paid: (order, items) => ({
    subject: `Your Satvik Urja order ${order.receipt}`,
    lines: [
      'Thank you for your order. We have received your payment.',
      '',
      `Order: ${order.receipt}`,
      `Amount paid: Rs ${order.amount_paise / 100}`,
      '',
      ...items.map((item) => `- ${itemLine(item)}`),
    ],
  }),
  dispatched: (order) => ({
    subject: `Your Satvik Urja order ${order.receipt} has been dispatched`,
    lines: [
      `Your order ${order.receipt} has been dispatched.`,
      ...(order.courier ? [`Courier: ${order.courier}`] : []),
      ...(order.tracking_number ? [`Tracking number: ${order.tracking_number}`] : []),
    ],
  }),
};

// Must run inside the transaction that changes the order. A failure here is
// rolled back on its own, so it can never undo that change.
export async function queueBuyerEmail(client, kind, order, { config, log, items }) {
  if (!config.buyerSiteUrl || !isEmail(order.email)) return;
  await client.query('SAVEPOINT buyer_email');
  try {
    const { subject, lines } = MESSAGES[kind](order, items);
    await queueEmail(client, {
      dedupeKey: `order-${order.id}-buyer-${kind}`,
      recipient: order.email,
      replyTo: config.notifyEmail,
      subject,
      body: [...lines, '', 'Track your order:', `${config.buyerSiteUrl}/track.html#${order.track_token}`].join('\n'),
    });
    await client.query('RELEASE SAVEPOINT buyer_email');
  } catch (err) {
    await client.query('ROLLBACK TO SAVEPOINT buyer_email');
    log.error({ order: order.receipt, failure: safeError(err) }, 'buyer email not queued');
  }
}
