import { createResendSender } from './email.js';
import { safeError } from './errors.js';

export const MAX_ATTEMPTS = 20;
const PER_RUN = 50;

// The claim is committed before sending, so no lock is held during HTTP and a
// crash only delays the email until the claim runs out.
const CLAIM = `
WITH due AS (
  SELECT id FROM email_queue
   WHERE sent_at IS NULL AND attempts < ${MAX_ATTEMPTS} AND next_attempt_at <= now()
   ORDER BY next_attempt_at, id
   FOR UPDATE SKIP LOCKED
   LIMIT 1)
UPDATE email_queue q SET attempts = q.attempts + 1, next_attempt_at = now() + interval '5 minutes'
  FROM due WHERE q.id = due.id
RETURNING q.id, q.recipient, q.reply_to, q.subject, q.body, q.attempts`;

const backoffSeconds = (attempts) => Math.min(60 * 2 ** (attempts - 1), 6 * 60 * 60);

export function createEmailWorker({ pool, config, log, send = createResendSender(config), intervalMs = 15_000 }) {
  // Asked at each run: the keys can be saved or removed while the shop runs.
  const configured = () => Boolean(config.resendApiKey && config.notifyEmail);
  let timer;
  let running;
  let stopping = false;

  async function sendOne(mail) {
    try {
      await send({
        id: mail.id,
        to: mail.recipient ?? config.notifyEmail,
        replyTo: mail.reply_to,
        subject: mail.subject,
        body: mail.body,
      });
    } catch (err) {
      await pool.query(
        'UPDATE email_queue SET last_error = $2, next_attempt_at = now() + make_interval(secs => $3) WHERE id = $1',
        [mail.id, String(err.message).slice(0, 500), backoffSeconds(mail.attempts)],
      );
      const details = { email: mail.id, attempts: mail.attempts, reason: err.message };
      if (mail.attempts >= MAX_ATTEMPTS) log.error(details, 'email given up after the last attempt');
      else log.warn(details, 'email not sent, will retry');
      return;
    }
    await pool.query('UPDATE email_queue SET sent_at = now(), last_error = NULL WHERE id = $1', [mail.id]);
  }

  async function drain() {
    for (let i = 0; i < PER_RUN && !stopping && configured(); i++) {
      const { rows: [mail] } = await pool.query(CLAIM);
      if (!mail) return;
      await sendOne(mail);
    }
  }

  // One run at a time: a tick during a run joins it.
  function runOnce() {
    if (!configured()) return Promise.resolve();
    running ??= drain()
      .catch((err) => log.error({ failure: safeError(err) }, 'email queue could not be processed'))
      .finally(() => { running = undefined; });
    return running;
  }

  return {
    runOnce,
    start() {
      if (!configured()) log.warn('RESEND_API_KEY or NOTIFY_EMAIL is not set: emails stay queued');
      timer = setInterval(runOnce, intervalMs);
      timer.unref();
    },
    async stop() {
      stopping = true;
      clearInterval(timer);
      await running;
    },
  };
}
