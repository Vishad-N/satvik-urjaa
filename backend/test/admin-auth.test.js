import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createUser, resetPassword } from '../src/admin/users.js';
import { COST, openAdmin, PASSWORD } from './admin-shop.js';

let shop;
let owner;
let staff;
before(async () => {
  shop = await openAdmin();
  owner = await shop.user('owner');
  staff = await shop.user('staff');
});
after(() => shop.close());

const PREFIX = '/api/v1/admin';
const STAFF_ROUTES = [
  'POST /login', 'POST /logout', 'GET /me', 'POST /password', 'GET /summary', 'GET /orders', 'GET /orders/:id', 'GET /orders.csv',
  'PATCH /orders/:id', 'GET /leads', 'PATCH /leads/:id', 'GET /reviews', 'PATCH /reviews/:id',
];
const routes = () => shop.app.routeList
  .filter((r) => r.url.startsWith(`${PREFIX}/`))
  .map((r) => ({ method: r.method, path: r.url.slice(PREFIX.length) }));
const concrete = (route) => route.path.replace(':id', '1');
const me = async (as) => (await shop.call('GET', '/me', { as })).statusCode;
const newStaff = async (email) => createUser(shop.pool, { email, name: 'New Person', role: 'staff' }, { cost: COST });

test('every admin route needs a session, and owner routes refuse staff', async () => {
  assert.equal(routes().filter((r) => r.method !== 'HEAD').length, 33);
  for (const route of routes()) {
    const name = `${route.method} ${route.path}`;
    if (name !== 'POST /login') {
      const anonymous = await shop.call(route.method, concrete(route));
      assert.equal(anonymous.statusCode, 401, name);
      assert.equal(anonymous.headers['cache-control'], 'no-store', name);
    }
    const allowed = STAFF_ROUTES.includes(name.replace(/^HEAD /, 'GET '));
    if (!allowed) {
      const res = await shop.call(route.method, concrete(route), { as: staff });
      assert.equal(res.statusCode, 403, name);
      if (route.method !== 'HEAD') assert.equal(res.json().code, 'forbidden', name);
    }
  }
  assert.equal((await shop.call('GET', '/nothing-here')).statusCode, 401);
  for (const url of ['/me', '/summary', '/orders', '/orders.csv', '/leads', '/reviews']) {
    assert.equal((await shop.call('GET', url, { as: staff })).statusCode, 200, url);
  }
});

test('every change needs the x-su-admin header', async () => {
  for (const route of routes().filter((r) => !['GET', 'HEAD'].includes(r.method))) {
    for (const value of [null, '0']) {
      const res = await shop.call(route.method, concrete(route), { as: owner, headers: { 'x-su-admin': value } });
      assert.equal(res.statusCode, 403, `${route.method} ${route.path}`);
    }
  }
  assert.equal(await me(owner), 200);
});

test('the cookie is locked down, and only its hash is stored', async () => {
  const { res, cookie } = await shop.login(staff.email);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  const header = res.headers['set-cookie'];
  for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/api/v1/admin', 'Secure', 'Max-Age=604800']) {
    assert.ok(header.includes(part), part);
  }
  const token = cookie.split('=')[1];
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  const [stored] = await shop.rows('SELECT count(*)::int AS n FROM admin_sessions WHERE token_hash = $1', [token]);
  assert.equal(stored.n, 0);
  assert.deepEqual(Object.keys(res.json().user), ['id', 'email', 'name', 'role', 'mustChangePassword']);
  assert.match((await shop.rows('SELECT password_hash FROM admin_users LIMIT 1'))[0].password_hash, /^scrypt\$1024\$8\$1\$/);

  const plain = await openAdmin({ config: { cookieSecure: false } });
  await createUser(plain.pool, { email: 'a@example.com', name: 'A', role: 'owner' }, { cost: COST });
  const made = await resetPassword(plain.pool, { email: 'A@example.com' }, { cost: COST });
  const insecure = await plain.login('a@example.com', made.temporaryPassword);
  assert.ok(!insecure.res.headers['set-cookie'].includes('Secure'));
  await plain.close();
});

test('sessions end after 12 hours idle, after 7 days, on logout and on deactivation', async () => {
  const user = await shop.user('staff');
  const age = (sql) => shop.pool.query(`UPDATE admin_sessions SET ${sql} WHERE user_id = $1`, [user.id]);
  await age("last_seen_at = now() - interval '11 hours'");
  assert.equal(await me(user), 200);
  const [{ fresh }] = await shop.rows(
    "SELECT last_seen_at > now() - interval '1 minute' AS fresh FROM admin_sessions WHERE user_id = $1", [user.id],
  );
  assert.ok(fresh);
  await age("last_seen_at = now() - interval '13 hours'");
  assert.equal(await me(user), 401);

  let again = await shop.login(user.email);
  await age("expires_at = now() - interval '1 second'");
  assert.equal(await me(again), 401);

  again = await shop.login(user.email);
  const [{ n }] = await shop.rows('SELECT count(*)::int AS n FROM admin_sessions WHERE user_id = $1', [user.id]);
  assert.equal(n, 1, 'old sessions are removed at login');
  const out = await shop.call('POST', '/logout', { as: again });
  assert.match(out.headers['set-cookie'], /Max-Age=0/);
  assert.equal(await me(again), 401);

  again = await shop.login(user.email);
  assert.equal((await shop.call('PATCH', `/users/${user.id}`, { as: owner, body: { active: false } })).statusCode, 200);
  assert.equal(await me(again), 401);
  assert.equal((await shop.login(user.email)).res.statusCode, 401);
  // Even a session that was somehow left behind does not work.
  await shop.pool.query('UPDATE admin_users SET active = true WHERE id = $1', [user.id]);
  again = await shop.login(user.email);
  await shop.pool.query('UPDATE admin_users SET active = false WHERE id = $1', [user.id]);
  assert.equal(await me(again), 401);
});

test('ten wrong passwords lock logins, with the same answer as any other failure', async () => {
  const user = await shop.user('staff');
  const unknown = (await shop.login('nobody@example.com', PASSWORD)).res;
  const attempts = await Promise.all(Array.from({ length: 10 }, () => shop.login(user.email, 'wrong password!')));
  const locked = (await shop.login(user.email)).res;
  for (const res of [unknown, ...attempts.map((a) => a.res), locked]) {
    assert.equal(res.statusCode, 401);
    assert.equal(res.body, unknown.body);
  }
  assert.equal(await me(user), 200, 'an existing session is unaffected');
  await shop.pool.query("UPDATE admin_users SET locked_until = now() - interval '1 second' WHERE id = $1", [user.id]);
  assert.equal((await shop.login(user.email, 'wrong password!')).res.statusCode, 401);
  assert.equal((await shop.login(user.email)).res.statusCode, 200);
});

test('logins are also limited per client', async () => {
  const headers = { 'cloudfront-viewer-address': '198.51.100.1:443' };
  let last;
  for (let i = 0; i < 11; i++) last = (await shop.login('nobody@example.com', PASSWORD, { headers })).res;
  assert.equal(last.statusCode, 429);
});

test('a temporary password must be changed first, and changing it ends other sessions', async () => {
  const made = await newStaff('temp@example.com');
  assert.ok(made.temporaryPassword.length >= 16);
  const first = await shop.login('TEMP@example.com', made.temporaryPassword);
  const second = await shop.login('temp@example.com', made.temporaryPassword);
  assert.equal(first.res.json().user.mustChangePassword, true);
  const refused = await shop.call('GET', '/orders', { as: first });
  assert.equal(refused.statusCode, 403);
  assert.equal(refused.json().code, 'change_password');
  assert.equal(await me(first), 200);

  const change = (current, next) => shop.call('POST', '/password', { as: first, body: { current, next } });
  assert.equal((await change('not the password', PASSWORD)).statusCode, 400);
  assert.equal((await change(made.temporaryPassword, 'short')).statusCode, 400);
  assert.equal((await change(made.temporaryPassword, 'x'.repeat(201))).statusCode, 400);
  assert.equal((await change(made.temporaryPassword, made.temporaryPassword)).statusCode, 400);
  assert.equal((await change(made.temporaryPassword, PASSWORD)).statusCode, 200);
  assert.equal((await shop.call('GET', '/orders', { as: first })).statusCode, 200);
  assert.equal(await me(second), 401);
});

test('users: add, duplicate, reset', async () => {
  const body = { email: 'Added@Example.com', name: 'Added', role: 'staff' };
  const added = await shop.call('POST', '/users', { as: owner, body });
  assert.equal(added.statusCode, 200);
  assert.equal(added.json().user.email, 'added@example.com');
  assert.equal((await shop.call('POST', '/users', { as: owner, body })).statusCode, 409);
  const session = await shop.login('added@example.com', added.json().temporaryPassword);
  const reset = await shop.call('POST', `/users/${added.json().user.id}/reset-password`, { as: owner });
  assert.equal(reset.statusCode, 200);
  assert.equal(await me(session), 401);
  assert.equal((await shop.login('added@example.com', added.json().temporaryPassword)).res.statusCode, 401);
  assert.equal((await shop.login('added@example.com', reset.json().temporaryPassword)).res.statusCode, 200);
  const list = (await shop.call('GET', '/users', { as: owner })).json().users;
  assert.ok(list.length > 2 && list.every((u) => !('password_hash' in u)));
});

test('the last active owner cannot be demoted or deactivated, even at the same moment', async () => {
  for (const body of [{ role: 'staff' }, { active: false }]) {
    assert.equal((await shop.call('PATCH', `/users/${owner.id}`, { as: owner, body })).statusCode, 409);
  }
  const other = await shop.user('owner');
  const results = await Promise.all([
    shop.call('PATCH', `/users/${other.id}`, { as: owner, body: { role: 'staff' } }),
    shop.call('PATCH', `/users/${owner.id}`, { as: other, body: { active: false } }),
  ]);
  assert.ok(results.some((r) => r.statusCode !== 200));
  const [{ n }] = await shop.rows("SELECT count(*)::int AS n FROM admin_users WHERE role = 'owner' AND active");
  assert.equal(n, 1);
});

test('logs hold no search text, passwords or tokens, and the audit no personal data', async () => {
  const user = await shop.user('staff');
  await shop.call('GET', '/orders?q=9876543210', { as: user });
  await shop.call('GET', '/order?q=9876543210', { as: user });
  await shop.app.inject('/api/v1/nowhere?q=9876543210');
  const log = shop.logs.join('');
  assert.ok(log.includes('/api/v1/admin/orders'));
  for (const secret of ['9876543210', '?q=', PASSWORD, user.cookie.split('=')[1], 'su_admin', '@example.com']) {
    assert.ok(!log.includes(secret), secret);
  }
  const audit = JSON.stringify(await shop.rows('SELECT action, target FROM admin_audit'));
  assert.ok(audit.includes('password_changed'));
  assert.ok(!audit.includes('@') && !audit.includes('Test '));
});
