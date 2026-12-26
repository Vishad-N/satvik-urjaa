// What products and media items have in common.
import { randomBytes } from 'node:crypto';
import { asObject } from '../input.js';
import { conflict, invalid } from './http.js';

// Names may be in Hindi only, which leaves nothing for the slug.
export function newId(name, fallback) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return `${slug || fallback}-${randomBytes(3).toString('hex')}`;
}

// Stops additions and reordering from running over each other. Table names are fixed.
export const lockList = (client, table) => client.query(`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`);

export function readUpdatedAt(body) {
  const { updated_at: readAt } = asObject(body);
  if (typeof readAt !== 'string' || !readAt) throw invalid('updated_at is needed.');
  return readAt;
}

export async function reorder(client, table, ids, type = null) {
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) throw invalid('ids must be a list.');
  await lockList(client, table);
  const { rows } = await client.query(`SELECT id FROM ${table}${type ? ' WHERE type = $1' : ''}`, type ? [type] : []);
  const given = new Set(ids);
  if (given.size !== ids.length || ids.length !== rows.length || !rows.every((r) => given.has(r.id))) {
    throw conflict('The list has changed. Please reload and try again.');
  }
  await client.query(
    `UPDATE ${table} t SET position = o.n - 1 FROM unnest($1::text[]) WITH ORDINALITY AS o (id, n) WHERE t.id = o.id`,
    [ids],
  );
}
