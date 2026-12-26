import { allowedContent, CONTENT_KEYS, isJson } from '../content-keys.js';
import { withTransaction } from '../db.js';
import { asObject } from '../input.js';
import { audit, conflict, invalid, notFound } from './http.js';

const bodyLimit = 1024 * 1024;

function readRevision(revision) {
  if (!Number.isInteger(revision)) throw invalid('revision is needed.');
  return revision;
}

function readStore(store) {
  if (!store || typeof store !== 'object' || Array.isArray(store)) throw invalid('store is needed.');
  for (const [key, value] of Object.entries(store)) {
    if (!CONTENT_KEYS.includes(key)) throw invalid(`${key.slice(0, 40)} cannot be saved here.`);
    if (!isJson(value)) throw invalid(`${key} must be text holding valid JSON.`);
  }
  return store;
}

// Locks the draft and makes sure it is still the one the admin was looking at.
async function lockDraft(client, revision) {
  const { rows: [draft] } = await client.query('SELECT * FROM content_draft WHERE id = 1 FOR UPDATE');
  if (draft.revision !== revision) throw conflict('The draft has changed. Please reload and try again.');
  return draft;
}

async function saveDraft(client, store, userId) {
  const { rows: [{ revision }] } = await client.query(
    `UPDATE content_draft SET store = $1, revision = revision + 1, updated_by = $2, updated_at = now()
      WHERE id = 1 RETURNING revision`,
    [store, userId],
  );
  return revision;
}

export function contentRoutes(scope, { pool }) {
  scope.get('/content', async () => {
    const { rows: [draft] } = await pool.query('SELECT store, revision, updated_at FROM content_draft WHERE id = 1');
    const { rows } = await pool.query(
      `SELECT s.version, s.published_at, u.name AS published_by_name
         FROM site_content s LEFT JOIN admin_users u ON u.id = s.published_by
        ORDER BY s.version DESC LIMIT 20`,
    );
    return { draft, versions: rows.map((v) => ({ ...v, version: Number(v.version) })) };
  });

  scope.put('/content/draft', { bodyLimit }, async (request) => {
    const body = asObject(request.body);
    const revision = readRevision(body.revision);
    const store = readStore(body.store);
    return withTransaction(pool, async (client) => {
      await lockDraft(client, revision);
      const next = await saveDraft(client, store, request.admin.id);
      await audit(client, request.admin.id, 'draft_saved', `revision:${next}`);
      return { revision: next };
    });
  });

  scope.post('/content/publish', async (request) => {
    const revision = readRevision(asObject(request.body).revision);
    return withTransaction(pool, async (client) => {
      const draft = await lockDraft(client, revision);
      // Browsers apply a version only when it differs, so it must always go up.
      const { rows: [{ version }] } = await client.query(
        `INSERT INTO site_content (version, store, published_by)
         SELECT greatest($1::bigint, coalesce(max(version), 0) + 1), $2::jsonb, $3::bigint FROM site_content
         RETURNING version`,
        [Date.now(), draft.store, request.admin.id],
      );
      await audit(client, request.admin.id, 'content_published', `version:${version}`);
      return { version: Number(version) };
    });
  });

  scope.post('/content/restore', async (request) => {
    const body = asObject(request.body);
    const revision = readRevision(body.revision);
    if (!Number.isSafeInteger(body.version)) throw invalid('version is needed.');
    return withTransaction(pool, async (client) => {
      await lockDraft(client, revision);
      const { rows: [old] } = await client.query('SELECT store FROM site_content WHERE version = $1', [body.version]);
      if (!old) throw notFound();
      const next = await saveDraft(client, allowedContent(old.store), request.admin.id);
      await audit(client, request.admin.id, 'content_restored', `version:${body.version}`);
      return { revision: next };
    });
  });
}
