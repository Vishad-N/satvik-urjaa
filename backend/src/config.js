import path from 'node:path';
import { DEFAULT_MEDIA_DIR } from './media-store.js';

export const SERVICE_SETTINGS = {
  razorpayKeyId: 'RAZORPAY_KEY_ID',
  razorpayKeySecret: 'RAZORPAY_KEY_SECRET',
  razorpayWebhookSecret: 'RAZORPAY_WEBHOOK_SECRET',
  resendApiKey: 'RESEND_API_KEY',
  notifyEmail: 'NOTIFY_EMAIL',
};

export function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  }
  const services = Object.fromEntries(
    Object.entries(SERVICE_SETTINGS).map(([key, name]) => [key, env[name] || '']),
  );
  return {
    databaseUrl: env.DATABASE_URL,
    port: Number(env.PORT || 4000),
    host: env.HOST || '127.0.0.1',
    ...services,
    notifyFrom: env.NOTIFY_FROM || 'Satvik Urja <onboarding@resend.dev>',
    // The admin cookie is sent over HTTPS only, unless this is switched off.
    cookieSecure: env.COOKIE_SECURE !== 'false',
    mediaDir: env.MEDIA_DIR ? path.resolve(env.MEDIA_DIR) : DEFAULT_MEDIA_DIR,
  };
}

export const missingSettings = (config) =>
  Object.entries(SERVICE_SETTINGS).filter(([key]) => !config[key]).map(([, name]) => name);
