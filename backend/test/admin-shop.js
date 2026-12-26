// The shop with admin users who are already logged in.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createUser } from '../src/admin/users.js';
import { createDiskStore } from '../src/media-store.js';
import { openShop } from './shop.js';

// Far cheaper than the real cost, so the tests stay quick.
export const COST = { N: 1024, r: 8, p: 1 };
export const PASSWORD = 'a long test password';

export async function openAdmin(options = {}) {
  const mediaDir = await fs.mkdtemp(path.join(os.tmpdir(), 'satvik-media-'));
  const shop = await openShop({ scryptCost: COST, mediaStore: createDiskStore(mediaDir), ...options });
  const { app } = shop;

  // One request to the admin API. `headers` can override or, with null, drop one.
  function call(method, url, { as, body, headers = {} } = {}) {
    const all = {
      'x-su-admin': '1',
      'x-vercel-forwarded-for': randomBytes(6).toString('hex'),
      ...(as && { cookie: as.cookie }),
      ...(body !== undefined && !Buffer.isBuffer(body) && { 'content-type': 'application/json' }),
      ...headers,
    };
    for (const name of Object.keys(all)) if (all[name] === null) delete all[name];
    return app.inject({
      method, url: `/api/v1/admin${url}`, headers: all,
      payload: typeof body === 'object' && !Buffer.isBuffer(body) ? JSON.stringify(body) : body,
    });
  }

  async function login(email, password = PASSWORD, extra) {
    const res = await call('POST', '/login', { body: { email, password }, ...extra });
    const cookie = String(res.headers['set-cookie'] ?? '').split(';')[0];
    return { res, cookie, email };
  }

  let count = 0;
  // A logged-in user who has changed the temporary password.
  async function user(role = 'owner') {
    const email = `${role}${++count}@example.com`;
    const made = await createUser(shop.pool, { email, name: `Test ${role} ${count}`, role }, { cost: COST });
    const session = await login(email, made.temporaryPassword);
    const changed = await call('POST', '/password', { as: session, body: { current: made.temporaryPassword, next: PASSWORD } });
    if (changed.statusCode !== 200) throw new Error(changed.body);
    return { ...session, id: made.user.id };
  }

  const close = async () => {
    await shop.close();
    await fs.rm(mediaDir, { recursive: true, force: true });
  };

  return { ...shop, call, login, user, mediaDir, close };
}
