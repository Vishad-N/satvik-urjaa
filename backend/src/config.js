import path from 'node:path';
import { DEFAULT_MEDIA_DIR } from './media-store.js';

export const SERVICE_SETTINGS = {
  razorpayKeyId: 'RAZORPAY_KEY_ID',
  razorpayKeySecret: 'RAZORPAY_KEY_SECRET',
  razorpayWebhookSecret: 'RAZORPAY_WEBHOOK_SECRET',
  resendApiKey: 'RESEND_API_KEY',
  notifyEmail: 'NOTIFY_EMAIL',
};

// The website's address, used in links sent to buyers.
function readSiteUrl(value) {
  if (!value) return '';
  const url = URL.parse(value);
  if (url?.protocol !== 'https:' || url.href !== `${url.origin}/`) {
    throw new Error('SITE_URL must be an https address with nothing after the domain, like https://www.example.com');
  }
  return url.origin;
}

// Encrypts the keys saved in the admin panel. Without it they cannot be saved there.
function readSettingsKey(value) {
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  if (!/^[A-Za-z0-9+/]{43}=?$/.test(value) || key.length !== 32) {
    throw new Error('SETTINGS_KEY must be 32 random bytes in base64');
  }
  return key;
}

export function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  }
  const services = Object.fromEntries(
    Object.entries(SERVICE_SETTINGS).map(([key, name]) => [key, env[name] || '']),
  );
  const siteUrl = readSiteUrl(env.SITE_URL);
  return {
    databaseUrl: env.DATABASE_URL,
    port: Number(env.PORT || 4000),
    host: env.HOST || '127.0.0.1',
    ...services,
    notifyFrom: env.NOTIFY_FROM || 'Satvik Urja <onboarding@resend.dev>',
    notifyFromSet: Boolean(env.NOTIFY_FROM),
    siteUrl,
    settingsKey: readSettingsKey(env.SETTINGS_KEY),
    // Empty means no emails to buyers: the default sender cannot write to them.
    buyerSiteUrl: env.NOTIFY_FROM ? siteUrl : '',
    // The admin cookie is sent over HTTPS only, unless this is switched off.
    cookieSecure: env.COOKIE_SECURE !== 'false',
    mediaDir: env.MEDIA_DIR ? path.resolve(env.MEDIA_DIR) : DEFAULT_MEDIA_DIR,
  };
}

export const missingSettings = (config) =>
  Object.entries(SERVICE_SETTINGS).filter(([key]) => !config[key]).map(([, name]) => name);
