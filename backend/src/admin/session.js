import { createHash, randomBytes } from 'node:crypto';

const NAME = 'su_admin';
const DAYS = 7;
const IDLE = "interval '12 hours'";

const sha256 = (token) => createHash('sha256').update(token).digest('hex');

function readToken(request) {
  for (const part of String(request.headers.cookie || '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === NAME && /^[A-Za-z0-9_-]{43}$/.test(value || '')) return value;
  }
  return null;
}

export function sessionCookie(token, config) {
  const maxAge = token ? DAYS * 24 * 60 * 60 : 0;
  const secure = config.cookieSecure === false ? '' : '; Secure';
  return `${NAME}=${token}; HttpOnly; SameSite=Strict; Path=/api/v1/admin; Max-Age=${maxAge}${secure}`;
}

// Returns the new token, or null if the account changed since its password was checked.
export async function createSession(pool, user) {
  await pool.query(`DELETE FROM admin_sessions WHERE expires_at <= now() OR last_seen_at <= now() - ${IDLE}`);
  const token = randomBytes(32).toString('base64url');
  // FOR SHARE: a password reset running now finishes first, or ends this session too.
  const { rowCount } = await pool.query(
    `INSERT INTO admin_sessions (token_hash, user_id, expires_at)
     SELECT $1, id, now() + interval '${DAYS} days' FROM admin_users
      WHERE id = $2 AND password_hash = $3 AND active FOR SHARE`,
    [sha256(token), user.id, user.password_hash],
  );
  return rowCount ? token : null;
}

export async function findSession(pool, request) {
  const token = readToken(request);
  if (!token) return null;
  const { rows: [user] } = await pool.query(
    `SELECT u.*, s.token_hash, s.last_seen_at < now() - interval '1 minute' AS stale
       FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND u.active AND s.expires_at > now() AND s.last_seen_at > now() - ${IDLE}`,
    [sha256(token)],
  );
  if (!user) return null;
  if (user.stale) await pool.query('UPDATE admin_sessions SET last_seen_at = now() WHERE token_hash = $1', [user.token_hash]);
  return { ...user, id: Number(user.id) };
}
