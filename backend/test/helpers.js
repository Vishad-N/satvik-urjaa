import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import pg from 'pg';
import { createPool } from '../src/db.js';

export const SITE_DIR = path.join(import.meta.dirname, '..', '..', 'vercel-site');

// A pool on a new, empty database, so test files cannot affect each other.
export async function freshDatabase() {
  const base = process.env.TEST_DATABASE_URL;
  if (!base) throw new Error('Run the tests with: npm test');
  const name = `test_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: base });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const url = new URL(base);
  url.pathname = `/${name}`;
  return createPool(url.href);
}

// Runs a script as a browser page would and returns a plain copy of `window`.
export function runScripts(...sources) {
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null },
    document: { addEventListener() {} },
  };
  vm.createContext(sandbox);
  for (const source of sources) vm.runInContext(source, sandbox);
  return JSON.parse(JSON.stringify(sandbox.window));
}

export const siteFile = (name) => fs.readFileSync(path.join(SITE_DIR, name), 'utf8');
