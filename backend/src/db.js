import path from 'node:path';
import pg from 'pg';

export function createPool(connectionString) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (err) => console.error('Database connection lost:', err.message));
  return pool;
}

export async function inTransaction(client, work) {
  await client.query('BEGIN');
  try {
    const result = await work();
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

export async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    return await inTransaction(client, () => work(client));
  } finally {
    client.release();
  }
}

// Case-insensitive because Windows paths may differ only in letter case.
export const isMain = (filename) =>
  Boolean(process.argv[1]) && path.resolve(process.argv[1]).toLowerCase() === filename.toLowerCase();
