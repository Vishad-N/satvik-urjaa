import { withTransaction } from '../db.js';
import { asObject, isEmail } from '../input.js';
import { publicUser } from './auth.js';
import { audit, conflict, flag, idParam, invalid, line, notFound, oneOf } from './http.js';
import { DEFAULT_COST, hashPassword, temporaryPassword } from './password.js';

const ROLES = ['owner', 'staff'];
const LOCK_KEY = 727002; // changes to who may log in happen one at a time

const listed = (u) => ({ ...publicUser(u), active: u.active, locked_until: u.locked_until, created_at: u.created_at });

function readEmail(value) {
  const email = line(value, 'Email', 100, { required: true }).toLowerCase();
  if (!isEmail(email)) throw invalid('Please check the email address.');
  return email;
}

export async function createUser(pool, { email, name, role }, { cost = DEFAULT_COST, actorId = null } = {}) {
  const values = [readEmail(email), line(name, 'Name', 80, { required: true }), oneOf(role, ROLES, 'Role')];
  const password = temporaryPassword();
  const hash = await hashPassword(password, cost);
  return withTransaction(pool, async (client) => {
    const { rows: [user] } = await client.query(
      `INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [...values, hash],
    );
    if (!user) throw conflict('There is already a user with that email address.');
    await audit(client, actorId, 'user_created', `user:${user.id}`);
    return { user: listed(user), temporaryPassword: password };
  });
}

// A new temporary password; the account is unlocked and logged out everywhere.
export async function resetPassword(pool, { id = null, email = null }, { cost = DEFAULT_COST, actorId = null } = {}) {
  const password = temporaryPassword();
  const hash = await hashPassword(password, cost);
  return withTransaction(pool, async (client) => {
    const { rows: [user] } = await client.query(
      `UPDATE admin_users SET password_hash = $3, must_change_password = true, failed_logins = 0, locked_until = NULL
        WHERE id = $1 OR email = lower($2) RETURNING *`,
      [id, email, hash],
    );
    if (!user) throw notFound();
    await client.query('DELETE FROM admin_sessions WHERE user_id = $1', [user.id]);
    await audit(client, actorId, 'password_reset', `user:${user.id}`);
    return { user: listed(user), temporaryPassword: password };
  });
}

export function userRoutes(scope, { pool, scryptCost }) {
  scope.get('/users', async () => {
    const { rows } = await pool.query('SELECT * FROM admin_users ORDER BY id');
    return { users: rows.map(listed) };
  });

  scope.post('/users', async (request) =>
    createUser(pool, asObject(request.body), { cost: scryptCost, actorId: request.admin.id }));

  scope.patch('/users/:id', async (request) => {
    const id = idParam(request);
    const body = asObject(request.body);
    const name = body.name === undefined ? null : line(body.name, 'Name', 80, { required: true });
    const role = body.role === undefined ? null : oneOf(body.role, ROLES, 'Role');
    const active = body.active === undefined ? null : flag(body.active, 'Active');
    return withTransaction(pool, async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
      const { rows: [user] } = await client.query(
        `UPDATE admin_users SET name = coalesce($2, name), role = coalesce($3, role), active = coalesce($4, active)
          WHERE id = $1 RETURNING *`,
        [id, name, role, active],
      );
      if (!user) throw notFound();
      const { rowCount } = await client.query("SELECT 1 FROM admin_users WHERE role = 'owner' AND active");
      if (!rowCount) throw conflict('There must be at least one active owner.');
      if (!user.active) await client.query('DELETE FROM admin_sessions WHERE user_id = $1', [id]);
      await audit(client, request.admin.id, 'user_changed', `user:${id}`);
      return { user: listed(user) };
    });
  });

  scope.post('/users/:id/reset-password', async (request) => {
    const { temporaryPassword: password } = await resetPassword(
      pool, { id: idParam(request) }, { cost: scryptCost, actorId: request.admin.id },
    );
    return { temporaryPassword: password };
  });
}
