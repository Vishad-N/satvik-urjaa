// Uploaded pictures. A store has save(name, bytes) and read(name); this one
// keeps them on disk. The public URL does not depend on the store.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_MEDIA_DIR = path.join(import.meta.dirname, '..', 'media');

const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const NAME = /^[a-f0-9]{64}\.(jpg|png|webp)$/;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Decided by the file's first bytes, never by its name or the header sent.
export function imageType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.subarray(0, 8).equals(PNG)) return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export const mediaName = (bytes, type) => `${createHash('sha256').update(bytes).digest('hex')}.${type}`;

export function createDiskStore(dir = DEFAULT_MEDIA_DIR) {
  const read = (name) => fs.readFile(path.join(dir, name)).catch((err) => {
    if (err.code === 'ENOENT') return null;
    throw err;
  });
  return {
    read,
    async save(name, bytes) {
      await fs.mkdir(dir, { recursive: true });
      // The name is the content's hash, so an existing file is the same picture.
      if (await read(name)) return;
      const tmp = path.join(dir, `${name}.${randomBytes(6).toString('hex')}.tmp`);
      try {
        await fs.writeFile(tmp, bytes);
        await fs.rename(tmp, path.join(dir, name));
      } finally {
        await fs.rm(tmp, { force: true });
      }
    },
  };
}

export function publicMediaRoute(app, { mediaStore }) {
  app.get('/api/v1/media/:file', async (request, reply) => {
    const match = NAME.exec(request.params.file);
    const bytes = match && await mediaStore.read(match[0]);
    if (!bytes) return reply.code(404).header('cache-control', 'no-store').send({ error: 'Not found.' });
    reply.header('cache-control', 'public, max-age=31536000, immutable').header('x-content-type-options', 'nosniff');
    return reply.type(CONTENT_TYPES[match[1]]).send(bytes);
  });
}
