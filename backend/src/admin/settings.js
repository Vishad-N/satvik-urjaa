// Razorpay and Resend keys, set by an owner. A secret is never sent back.
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { asObject, isEmail } from '../input.js';
import { encrypt, loadSettings, PAIR, secretHint, SETTINGS } from '../settings.js';
import { limit } from './auth.js';
import { audit, HttpError, invalid } from './http.js';
import { MAX_LENGTH, verifyPassword } from './password.js';

const LOCK_KEY = 727003; // settings are saved one request at a time

const matching = (pattern) => (value) => pattern.test(value);
const hasControl = (value) => /[\u0000-\u001f\u007f\u2028\u2029]/.test(value);
const isSender = (value) => {
  const named = /^[^<>"]+ <([^<>\s]+)>$/.exec(value);
  return value.length <= 200 && !hasControl(value) && !/[<>"]/.test(named ? named[1] : value) && isEmail(named ? named[1] : value);
};
const RULES = {
  RAZORPAY_KEY_ID: [matching(/^rzp_(test|live)_[A-Za-z0-9]{8,40}$/), 'The Razorpay key ID starts with rzp_test_ or rzp_live_.'],
  RAZORPAY_KEY_SECRET: [matching(/^[\x21-\x7e]{8,200}$/), 'The Razorpay key secret must be at least 8 characters, with no spaces.'],
  RAZORPAY_WEBHOOK_SECRET: [matching(/^[\x21-\x7e]{8,200}$/), 'The webhook secret must be at least 8 characters, with no spaces.'],
  RESEND_API_KEY: [matching(/^re_[A-Za-z0-9_]{8,200}$/), 'The Resend API key starts with re_ and has no spaces.'],
  NOTIFY_EMAIL: [(v) => v.length <= 200 && !hasControl(v) && isEmail(v), 'Please check the email address for order emails.'],
  NOTIFY_FROM: [isSender, 'The sender must be an email address, or a name and an address like Shop <orders@example.com>.'],
};

function readValues(input) {
  const entries = Object.entries(asObject(input));
  if (Array.isArray(input) || !entries.length) throw invalid('Nothing was changed.');
  const values = new Map();
  for (const [name, value] of entries) {
    if (!Object.hasOwn(SETTINGS, name)) throw invalid('That setting is not known.');
    if (value === null) {
      values.set(name, null);
      continue;
    }
    const text = typeof value === 'string' ? value.trim() : '';
    const [valid, message] = RULES[name];
    if (!valid(text)) throw invalid(message);
    values.set(name, text);
  }
  const [id, secret] = PAIR.map((name) => values.get(name));
  if ((id === undefined) !== (secret === undefined) || (id === null) !== (secret === null)) {
    throw invalid('Enter the Razorpay key ID and the key secret together.');
  }
  return values;
}

export function settingsRoutes(scope, { pool, config, razorpay, sendEmail }) {
  const current = async (log) => {
    const { rows, saved, unreadable, environment } = await loadSettings({ pool, config, log });
    const settings = Object.entries(SETTINGS).map(([name, { key, secret }]) => {
      const row = rows.get(name);
      const fromServer = name === 'NOTIFY_FROM' ? config.notifyFromSet : Boolean(environment[key]);
      const state = unreadable.has(name) ? 'unreadable' : row ? 'panel' : fromServer ? 'server' : 'none';
      let hint = '';
      if (state === 'unreadable') hint = row.hint;
      else if (state !== 'none') {
        const value = saved.get(name) ?? environment[key] ?? '';
        hint = secret ? secretHint(value) : value;
      }
      return { name, state, hint, updated_at: row?.updated_at ?? null };
    });
    return {
      available: Boolean(config.settingsKey),
      settings,
      razorpayMode: /^rzp_(test|live)_/.exec(config.razorpayKeyId ?? '')?.[1] ?? null,
      siteUrlSet: Boolean(config.siteUrl || config.buyerSiteUrl),
      buyerEmails: Boolean(config.buyerSiteUrl && config.resendApiKey && config.notifyEmail),
    };
  };

  scope.get('/settings', async (request) => current(request.log));

  scope.put('/settings', { config: limit }, async (request) => {
    if (!config.settingsKey) {
      throw new HttpError(503, 'Keys cannot be saved here: SETTINGS_KEY is not set on the server.');
    }
    const { password, values: input } = asObject(request.body);
    if (typeof password !== 'string' || password.length > MAX_LENGTH
      || !await verifyPassword(password, request.admin.password_hash)) {
      throw invalid('Your current password is not right.');
    }
    const values = readValues(input);

    // Checked before saving, and outside the transaction.
    const [keyId, keySecret] = PAIR.map((name) => values.get(name));
    if (keyId) {
      try {
        await razorpay.checkKeys({ keyId, keySecret });
      } catch (err) {
        if (err.status === 401) throw invalid('Razorpay did not accept these keys. Nothing was saved.');
        request.log.warn({ status: err.status }, 'Razorpay keys could not be checked');
        throw new HttpError(502, 'Razorpay could not be reached to check the keys. Nothing was saved.');
      }
    }

    await withTransaction(pool, async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
      for (const [name, value] of values) {
        if (value === null) {
          await client.query('DELETE FROM app_settings WHERE name = $1', [name]);
        } else {
          await client.query(
            `INSERT INTO app_settings (name, value, hint, updated_by) VALUES ($1, $2, $3, $4)
             ON CONFLICT (name) DO UPDATE SET value = $2, hint = $3, updated_by = $4, updated_at = now()`,
            [name, encrypt(config.settingsKey, name, value), SETTINGS[name].secret ? secretHint(value) : '', request.admin.id],
          );
        }
        await audit(client, request.admin.id, 'settings_changed', `settings:${name}`);
      }
    });
    return current(request.log);
  });

  // Straight to Resend, not through the queue, so the owner sees the answer now.
  scope.post('/settings/test-email', { config: limit }, async (request) => {
    if (!config.resendApiKey || !config.notifyEmail) {
      throw new HttpError(503, 'Set the Resend API key and the address for order emails first.');
    }
    await audit(pool, request.admin.id, 'settings_test_email');
    try {
      await sendEmail({
        id: `test-${randomUUID()}`, // the idempotency key, new every time
        to: config.notifyEmail,
        replyTo: null,
        subject: 'Test email from your Satvik Urja shop',
        body: 'Emails from your shop are working. Order and lead emails come to this address.',
      });
    } catch (err) {
      request.log.warn({ status: err.status }, 'test email not sent');
      throw new HttpError(502, err.status
        ? `Resend did not send the email (status ${err.status}). Check the API key and the sender.`
        : 'Resend could not be reached. Please try again.');
    }
    return { ok: true };
  });
}
