// Same cleaning as the Vercel functions this API replaces.
export const clean = (v, max = 200) =>
  String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export const asObject = (v) => (v && typeof v === 'object' ? v : {});
