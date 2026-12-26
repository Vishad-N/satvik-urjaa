import etag from '@fastify/etag';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { catalogScript } from './catalog.js';
import { errorHandler } from './errors.js';
import { leadRoutes } from './leads.js';
import { orderRoutes } from './orders.js';
import { createRazorpay } from './razorpay.js';
import { webhookRoutes } from './webhook.js';

// The site reaches the API through Vercel's proxy, so request.ip would be the
// same for every buyer. The header can be faked; that is accepted.
const clientKey = (request) => String(request.headers['x-vercel-forwarded-for'] || request.ip).slice(0, 100);

export async function buildApp({ pool, staticDir, logger = true, config = {}, razorpay = createRazorpay(config) }) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024, trustProxy: 'loopback' });
  app.setErrorHandler(errorHandler);
  // Applies only to the routes that ask for a limit.
  await app.register(rateLimit, { global: false, keyGenerator: clientKey });

  // Registered in its own scope so ETags apply to the catalogue only.
  await app.register(async (scope) => {
    await scope.register(etag);
    scope.get('/api/v1/catalog.js', async (request, reply) => {
      reply.type('text/javascript; charset=utf-8');
      try {
        const body = await catalogScript(pool);
        reply.header('cache-control', 'public, max-age=60, stale-while-revalidate=60');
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

  orderRoutes(app, { pool, config, razorpay });
  webhookRoutes(app, { pool, config });
  leadRoutes(app, { pool });

  if (staticDir) {
    // Imported here because it is only a development dependency.
    const { default: fastifyStatic } = await import('@fastify/static');
    await app.register(fastifyStatic, { root: staticDir });
  }

  return app;
}
