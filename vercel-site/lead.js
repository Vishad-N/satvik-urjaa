/* Sends a website form to the API (/api/lead when the API catalogue is not loaded). Resolves to '' on success, or a message to show. */
window.sendLead = async function (type, fields) {
  const fallback = 'Sorry, this could not be sent. Please email satvikurja.store@gmail.com';
  try {
    const r = await fetch(window.CATALOG ? '/api/v1/leads' : '/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, ...fields }) });
    if (r.ok) return '';
    const data = await r.json().catch(() => ({}));
    return r.status === 400 && data.error ? data.error : fallback;
  } catch (e) {
    return fallback;
  }
};
