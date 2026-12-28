import crypto from 'node:crypto';

export function createRazorpay(config) {
  // Read at each call: an owner can change the keys while the shop runs.
  const saved = () => ({ keyId: config.razorpayKeyId, keySecret: config.razorpayKeySecret });

  async function call(path, body, { keyId, keySecret } = saved()) {
    const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      const err = new Error(data?.error?.description || `Razorpay replied ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    createOrder: (order) => call('/orders', order),
    fetchPayment: (id) => call(`/payments/${encodeURIComponent(id)}`),
    refundPayment: (id, amount) => call(`/payments/${encodeURIComponent(id)}/refund`, { amount }),
    // Any request that needs a login shows whether new keys are accepted.
    checkKeys: (keys) => call('/payments?count=1', undefined, keys),
  };
}

// Constant-time comparison of a received hex HMAC-SHA256 with the expected one.
export function signatureMatches(secret, data, signature) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(data).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
