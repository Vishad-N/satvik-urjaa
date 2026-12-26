// scrypt, because Node 22 has no Argon2 built in.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './http.js';

export const DEFAULT_COST = { N: 2 ** 16, r: 8, p: 2 };
export const MIN_LENGTH = 12;
export const MAX_LENGTH = 200;

const derive = promisify(scrypt);
const key = (password, salt, { N, r, p }) =>
  derive(password, salt, 32, { N, r, p, maxmem: 256 * r * (N + p + 2) });

export async function hashPassword(password, cost = DEFAULT_COST) {
  const salt = randomBytes(16);
  const hash = await key(password, salt, cost);
  return ['scrypt', cost.N, cost.r, cost.p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const [, N, r, p, salt, hash] = stored.split('$');
  const actual = await key(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(actual, Buffer.from(hash, 'base64'));
}

export function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
    throw new HttpError(400, `A password must be ${MIN_LENGTH} to ${MAX_LENGTH} characters.`);
  }
}

export const temporaryPassword = () => randomBytes(15).toString('base64url');
