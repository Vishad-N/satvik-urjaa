// Starts one temporary PostgreSQL, runs all tests against it, then removes it.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createCluster } from './embedded-pg.js';

const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer().on('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'satvik-test-'));
const cluster = createCluster({ dir: path.join(tmp, 'data'), port: await freePort() });
// Ctrl+C also reaches the test process; stay alive so the cleanup below runs.
process.on('SIGINT', () => {});
try {
  await cluster.start();
  process.exitCode = await new Promise((resolve, reject) => {
    const tests = spawn(process.execPath, ['--test', '--test-concurrency=3', 'test/*.test.js'], {
      cwd: path.join(import.meta.dirname, '..'),
      stdio: 'inherit',
      env: { ...process.env, TEST_DATABASE_URL: cluster.url('postgres') },
    });
    tests.on('error', reject);
    tests.on('exit', (code) => resolve(code ?? 1));
  });
} finally {
  await cluster.stop().catch(() => {});
  await fs.rm(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
