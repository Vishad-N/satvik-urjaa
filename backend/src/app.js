import etag from '@fastify/etag';
import Fastify from 'fastify';
import { catalogScript } from './catalog.js';

export async function buildApp({ pool, staticDir, logger = true }) {
  const app = Fastify({ logger });

  // Registered in its own scope so ETags apply to the catalogue only.
  await app.register(async (scope) => {
    await scope.register(etag);
    scope.get('/api/v1/catalog.js', async (request, reply) => {
      reply.type('text/javascript; charset=utf-8');
      try {
        const body = await catalogScript(pool);
        reply.header('cache-control', 'public, max-age=60, stale-while-revalidate=600');
        return body;
      } catch (err) {
        request.log.error(err, 'catalogue could not be read');
        reply.code(500).header('cache-control', 'no-store');
        return '/* catalogue unavailable */\n';
      }
    });
  });

  app.get('/api/v1/health', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    try {
      await pool.query('SELECT 1');
      return { ok: true };
    } catch (err) {
      request.log.error(err, 'health check failed');
      reply.code(503);
      return { ok: false };
    }
  });

  if (staticDir) {
    // Imported here because it is only a development dependency.
    const { default: fastifyStatic } = await import('@fastify/static');
    await app.register(fastifyStatic, { root: staticDir });
  }

  return app;
}
