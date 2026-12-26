// Creates an admin user, or with --reset gives an existing one a new temporary password.
import { parseArgs } from 'node:util';
import { createUser, resetPassword } from '../src/admin/users.js';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db.js';

const USAGE = 'Usage: npm run create-admin -- <email> "<name>" [--role staff] [--reset] [--dev]';
let pool;
try {
  const { values, positionals: [email, name] } = parseArgs({
    allowPositionals: true,
    options: { role: { type: 'string', default: 'owner' }, reset: { type: 'boolean' }, dev: { type: 'boolean' } },
  });
  if (!email || (!name && !values.reset)) throw new Error(USAGE);

  let databaseUrl;
  if (values.dev) {
    const { createCluster, DEV } = await import('./embedded-pg.js');
    databaseUrl = createCluster(DEV).url(DEV.database);
  } else {
    databaseUrl = loadConfig().databaseUrl;
  }
  pool = createPool(databaseUrl);
  const { user, temporaryPassword } = values.reset
    ? await resetPassword(pool, { email })
    : await createUser(pool, { email, name, role: values.role });
  console.log(`${values.reset ? 'Password reset for' : 'Created'} ${user.role} ${user.email}.`);
  console.log(`Temporary password (shown only once): ${temporaryPassword}`);
  if (!user.active) console.log('This user is deactivated and cannot log in until an owner activates them.');
} catch (err) {
  let message = err.message;
  if (err.status === 404) message = 'There is no user with that email address.';
  else if (err.status === 409) message = `${message} Add --reset to give them a new temporary password.`;
  else if (err.code === '42P01') message = 'The admin tables are missing. Run: npm run migrate';
  else if (err.code === 'ECONNREFUSED') message = 'The database cannot be reached. With --dev, start "npm run dev" first.';
  console.error(message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
