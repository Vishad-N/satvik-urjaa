export const itemLine = (item) => `${item.name}${item.variant ? ` (${item.variant})` : ''} x${item.qty}`;

// Without a recipient the email goes to the shop owner.
export async function queueEmail(client, { dedupeKey, recipient, replyTo, subject, body }) {
  await client.query(
    `INSERT INTO email_queue (dedupe_key, recipient, reply_to, subject, body) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [dedupeKey, recipient || null, replyTo || null, subject, body],
  );
}

export function orderEmail(order, items) {
  const rupees = order.amount_paise / 100;
  return {
    subject: `New paid order ${order.receipt} - Rs ${rupees}`,
    body: [
      `Order: ${order.receipt} (${order.razorpay_order_id})`,
      `Paid: Rs ${rupees}`,
      '',
      ...items.map((item) => `- ${itemLine(item)}`),
      '',
      `Name: ${order.customer_name}`,
      `Phone: ${order.phone}`,
      `Email: ${order.email}`,
      `Address: ${order.address}, ${order.city}, ${order.state} - ${order.pincode}`,
      `Gotra: ${order.gotra}`,
    ].join('\n'),
  };
}

// `config` is read at each send: an owner can change these while the shop runs.
export function createResendSender(config) {
  return async ({ id, to, replyTo, subject, body }) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.resendApiKey}`,
        'content-type': 'application/json',
        'idempotency-key': `email-${id}`,
      },
      body: JSON.stringify({
        from: config.notifyFrom,
        to: [to],
        subject,
        text: body,
        ...(replyTo && { reply_to: replyTo }),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw Object.assign(new Error(`Resend replied ${res.status}`), { status: res.status });
  };
}
