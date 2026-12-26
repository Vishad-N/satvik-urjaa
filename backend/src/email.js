export const itemLine = (item) => `${item.name}${item.variant ? ` (${item.variant})` : ''} x${item.qty}`;

export async function queueEmail(client, { dedupeKey, replyTo, subject, body }) {
  await client.query(
    `INSERT INTO email_queue (dedupe_key, reply_to, subject, body) VALUES ($1, $2, $3, $4)
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [dedupeKey, replyTo || null, subject, body],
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

export function createResendSender({ resendApiKey, notifyFrom }) {
  return async ({ id, to, replyTo, subject, body }) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${resendApiKey}`,
        'content-type': 'application/json',
        'idempotency-key': `email-${id}`,
      },
      body: JSON.stringify({
        from: notifyFrom,
        to: [to],
        subject,
        text: body,
        ...(replyTo && { reply_to: replyTo }),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend replied ${res.status}`);
  };
}
