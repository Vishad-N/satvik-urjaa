import { imageType, mediaName } from '../media-store.js';
import { audit, HttpError } from './http.js';

// Its own scope, so the raw bytes are kept whatever content type is sent.
export async function uploadRoutes(scope, { pool, mediaStore }) {
  scope.removeAllContentTypeParsers();
  scope.addContentTypeParser('*', { parseAs: 'buffer' }, (request, body, done) => done(null, body));

  scope.post('/uploads', { bodyLimit: 5 * 1024 * 1024 }, async (request) => {
    const bytes = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    const type = imageType(bytes);
    if (!type) throw new HttpError(400, 'Only JPEG, PNG and WebP pictures can be uploaded.');
    const name = mediaName(bytes, type);
    await mediaStore.save(name, bytes);
    await audit(pool, request.admin.id, 'uploaded', name);
    return { url: `/api/v1/media/${name}` };
  });
}
