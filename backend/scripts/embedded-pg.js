// A private PostgreSQL for development and tests, using the binaries that come
// with embedded-postgres. pg_ctl is used to start and stop it because that
// shuts the server down cleanly on Windows too.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';

// The database `npm run dev` uses.
export const DEV = { dir: path.join(import.meta.dirname, '..', '.pgdata'), port: 5544, database: 'satvik_urja' };

const PASSWORD = 'local-dev-only';
const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[os.platform()];
const { initdb, pg_ctl: pgCtl } = await import(`@embedded-postgres/${platform}-${os.arch()}`);

function run(command, args) {
  return new Promise((resolve, reject) => {
    // No pipes: the database server would inherit them and keep them open.
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    child.on('error', reject);
    child.on('exit', resolve);
  });
}

export function createCluster({ dir, port }) {
  const log = path.join(dir, 'server.log');
  const url = (database) => `postgres://postgres:${PASSWORD}@127.0.0.1:${port}/${database}`;
  const isRunning = async () => (await run(pgCtl, ['status', '-D', dir])) === 0;

  async function init() {
    if (await fs.access(path.join(dir, 'PG_VERSION')).then(() => true, () => false)) return;
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'satvik-pw-'));
    try {
      const pwfile = path.join(tmp, 'pw');
      await fs.writeFile(pwfile, PASSWORD);
      // UTF8 and locale C: the Windows default encoding cannot store Hindi.
      const code = await run(initdb, [`--pgdata=${dir}`, '--username=postgres', `--pwfile=${pwfile}`,
        '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C']);
      if (code !== 0) throw new Error(`initdb failed with exit code ${code} for ${dir}`);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  }

  return {
    url,
    // Resolves to false if a server was already running on this data folder.
    async start() {
      await init();
      if (await isRunning()) return false;
      const code = await run(pgCtl, ['start', '-D', dir, '-l', log, '-w',
        '-o', `-p ${port} -c listen_addresses=127.0.0.1 -c unix_socket_directories=`]);
      if (code !== 0) {
        const tail = await fs.readFile(log, 'utf8').then((s) => s.slice(-2000), () => '');
        throw new Error(`PostgreSQL did not start on port ${port}.\n${tail}`);
      }
      return true;
    },
    async stop() {
      await run(pgCtl, ['stop', '-D', dir, '-m', 'fast', '-w']);
      if (await isRunning()) throw new Error(`PostgreSQL is still running on ${dir}`);
    },
    async ensureDatabase(name) {
      const client = new pg.Client({ connectionString: url('postgres') });
      await client.connect();
      try {
        const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
        if (!found.rowCount) await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
      } finally {
        await client.end();
      }
      return url(name);
    },
  };
}
