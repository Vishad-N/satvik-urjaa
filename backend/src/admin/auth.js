import { randomBytes } from 'node:crypto';
import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { audit, conflict, HttpError, invalid } from './http.js';
import { checkNewPassword, hashPassword, MAX_LENGTH, verifyPassword } from './password.js';
import { createSession, sessionCookie } from './session.js';

const MAX_FAILURES = 10;
export const limit = { rateLimit: { max: 10, timeWindow: '15 minutes' } };

// Counted before the password is checked, so parallel guesses cannot get past
// the limit. A successful login sets the count back to nothing.
const CLAIM_ATTEMPT = `
UPDATE admin_users SET
       failed_logins = CASE WHEN locked_until IS NULL THEN failed_logins + 1 ELSE 1 END,
       locked_until = CASE WHEN locked_until IS NULL AND failed_logins + 1 >= ${MAX_FAILURES}
                           THEN now() + interval '15 minutes' END
 WHERE email = $1 AND active AND (locked_until IS NULL OR locked_until <= now())
RETURNING id, email, name, role, password_hash, must_change_password`;

export const publicUser = (u) => ({
  id: Number(u.id), email: u.email, name: u.name, role: u.role, mustChangePassword: u.must_change_password,
});

export function authRoutes(scope, { pool, config, scryptCost }) {
  // Checked when there is no account to check, so that answer takes as long.
  const dummy = hashPassword(randomBytes(24).toString('base64'), scryptCost);
  const wrong = () => new HttpError(401, 'Wrong email or password.');

  scope.post('/login', { config: { open: true, ...limit } }, async (request, reply) => {
    const { email, password } = asObject(request.body);
    if (typeof email !== 'string' || typeof password !== 'string' || !password || password.length > MAX_LENGTH) throw wrong();
    const { rows: [user] } = await pool.query(CLAIM_ATTEMPT, [email.trim().toLowerCase().replaceAll('\0', '')]);
    const ok = await verifyPassword(password, user?.password_hash ?? await dummy);
    if (!user || !ok) throw wrong();

    await pool.query('UPDATE admin_users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [user.id]);
    const token = await createSession(pool, user);
    if (!token) throw wrong();
    await audit(pool, user.id, 'login', `user:${user.id}`);
    reply.header('set-cookie', sessionCookie(token, config));
    return { user: publicUser(user) };
  });

  scope.post('/logout', { config: { staff: true, anyPassword: true } }, async (request, reply) => {
    await withTransaction(pool, async (client) => {
      await client.query('DELETE FROM admin_sessions WHERE token_hash = $1', [request.admin.token_hash]);
      await audit(client, request.admin.id, 'logout', `user:${request.admin.id}`);
    });
    reply.header('set-cookie', sessionCookie('', config));
    return { ok: true };
  });

  scope.get('/me', { config: { staff: true, anyPassword: true } }, async (request) => ({ user: publicUser(request.admin) }));

  scope.post('/password', { config: { staff: true, anyPassword: true, ...limit } }, async (request) => {
    const { current, next } = asObject(request.body);
    const { id, password_hash: old, token_hash: session } = request.admin;
    if (typeof current !== 'string' || current.length > MAX_LENGTH || !await verifyPassword(current, old)) {
      throw invalid('Your current password is not right.');
    }
    checkNewPassword(next);
    if (next === current) throw invalid('Please choose a password different from the current one.');
    const hash = await hashPassword(next, scryptCost);
    await withTransaction(pool, async (client) => {
      const { rowCount } = await client.query(
        'UPDATE admin_users SET password_hash = $3, must_change_password = false WHERE id = $1 AND password_hash = $2',
        [id, old, hash],
      );
      if (!rowCount) throw conflict();
      await client.query('DELETE FROM admin_sessions WHERE user_id = $1 AND token_hash <> $2', [id, session]);
      await audit(client, id, 'password_changed', `user:${id}`);
    });
    return { ok: true };
  });
}
