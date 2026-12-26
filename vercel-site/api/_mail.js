// Sends an email to the shop owner through Resend (https://resend.com).
// Vercel environment variables: RESEND_API_KEY, NOTIFY_EMAIL, and optionally
// NOTIFY_FROM (needs a domain verified in Resend).
const configured = () => Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL);

async function sendMail({ subject, text, replyTo, key }) {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY}` };
  if (key) headers['Idempotency-Key'] = key; // the same order is emailed only once
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from: process.env.NOTIFY_FROM || 'Satvik Urja <onboarding@resend.dev>',
      to: [process.env.NOTIFY_EMAIL],
      subject,
      text,
      ...(replyTo ? { reply_to: replyTo } : {})
    })
  });
  if (!r.ok) throw new Error(`Resend replied ${r.status}`);
}

module.exports = { configured, sendMail };
