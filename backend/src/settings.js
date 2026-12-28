// Payment and email settings saved in the admin panel. A saved value wins over
// the environment's; removing it goes back to the environment's.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { safeError } from './errors.js';

export const SETTINGS = {
  RAZORPAY_KEY_ID: { key: 'razorpayKeyId' },
  RAZORPAY_KEY_SECRET: { key: 'razorpayKeySecret', secret: true },
  RAZORPAY_WEBHOOK_SECRET: { key: 'razorpayWebhookSecret', secret: true },
  RESEND_API_KEY: { key: 'resendApiKey', secret: true },
  NOTIFY_EMAIL: { key: 'notifyEmail' },
  NOTIFY_FROM: { key: 'notifyFrom' },
};
// Only work together, so one is never used without the other.
export const PAIR = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'];

// The name is authenticated with the value, so rows cannot be swapped.
export function encrypt(key, name, value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(name));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64'))].join('.');
}

export function decrypt(key, name, stored) {
  const [version, iv, tag, data] = stored.split('.');
  if (version !== 'v1') throw new Error('unknown version');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'), { authTagLength: 16 })
    .setAAD(Buffer.from(name)).setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}

export const secretHint = (value) => `••••${value.length >= 12 ? value.slice(-4) : ''}`;

// `config` is changed in place, so what the environment said is kept aside.
const states = new WeakMap();
function stateOf(config) {
  if (!states.has(config)) {
    const environment = Object.fromEntries(Object.values(SETTINGS).map(({ key }) => [key, config[key]]));
    states.set(config, { environment: { ...environment, buyerSiteUrl: config.buyerSiteUrl }, queue: Promise.resolve() });
  }
  return states.get(config);
}

async function read(pool, config, environment, log) {
  const { rows } = await pool.query('SELECT name, value, hint, updated_at FROM app_settings');
  const saved = new Map();
  const unreadable = new Set();
  for (const row of rows) {
    try {
      saved.set(row.name, decrypt(config.settingsKey, row.name, row.value));
    } catch {
      unreadable.add(row.name);
      log.warn({ setting: row.name }, 'saved setting cannot be read with this server\'s key; save it again in the admin panel');
    }
  }
  if (PAIR.some((name) => unreadable.has(name))) PAIR.forEach((name) => saved.delete(name));
  for (const [name, { key }] of Object.entries(SETTINGS)) config[key] = saved.get(name) ?? environment[key];
  // As in config.js: buyers are emailed only with a sender of our own and SITE_URL.
  config.buyerSiteUrl = (saved.has('NOTIFY_FROM') && config.siteUrl) || environment.buyerSiteUrl;
  return { rows: new Map(rows.map((row) => [row.name, row])), saved, unreadable, environment };
}

// Applies what is saved onto `config`. One at a time, so that of two saves the
// later read is also the later one applied.
export function loadSettings({ pool, config, log }) {
  if (!config.settingsKey) {
    return Promise.resolve({ rows: new Map(), saved: new Map(), unreadable: new Set(), environment: stateOf(config).environment });
  }
  const state = stateOf(config);
  const run = state.queue.then(() => read(pool, config, state.environment, log));
  state.queue = run.catch(() => {});
  return run;
}

// For startup: never stops the shop, and asks again if the database is not ready.
export async function startSettings(options, retryMs = 10_000) {
  try {
    await loadSettings(options);
  } catch (err) {
    options.log.warn({ failure: safeError(err) }, 'saved settings could not be read; trying again');
    setTimeout(() => startSettings(options, retryMs), retryMs).unref();
  }
}
