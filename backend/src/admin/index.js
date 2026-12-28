import { errorHandler } from '../errors.js';
import { authRoutes } from './auth.js';
import { contentRoutes } from './content.js';
import { csvRoute } from './csv.js';
import { HttpError } from './http.js';
import { leadAdminRoutes } from './leads.js';
import { mediaRoutes } from './media.js';
import { orderAdminRoutes } from './orders.js';
import { DEFAULT_COST } from './password.js';
import { productRoutes } from './products.js';
import { refundRoute } from './refund.js';
import { reviewAdminRoutes } from './reviews.js';
import { findSession } from './session.js';
import { settingsRoutes } from './settings.js';
import { summaryRoutes } from './summary.js';
import { uploadRoutes } from './uploads.js';
import { userRoutes } from './users.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// Every route here needs an owner's session unless its config says otherwise:
//   staff        staff may use it too
//   anyPassword  usable before the temporary password has been changed
//   open         no session needed (login only)
export async function adminRoutes(scope, { pool, config, razorpay, mediaStore, sendEmail, scryptCost = DEFAULT_COST }) {
  scope.decorateRequest('admin', null);

  scope.addHook('onRequest', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    // Another site cannot add this header without a CORS preflight, which fails.
    if (!SAFE_METHODS.includes(request.method) && request.headers['x-su-admin'] !== '1') {
      throw new HttpError(403, 'This request was not sent by the admin page.', 'csrf');
    }
    const { open, staff, anyPassword } = request.routeOptions.config ?? {};
    if (open === true) return;
    const user = await findSession(pool, request);
    if (!user) throw new HttpError(401, 'Please log in.', 'login');
    if (user.must_change_password && anyPassword !== true) {
      throw new HttpError(403, 'Please change your temporary password first.', 'change_password');
    }
    if (user.role !== 'owner' && staff !== true) throw new HttpError(403, 'Only an owner can do this.', 'forbidden');
    request.admin = user;
  });

  scope.setErrorHandler((err, request, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message, code: err.code });
    return errorHandler(err, request, reply);
  });
  scope.setNotFoundHandler((request, reply) => reply.code(404).send({ error: 'Not found.' }));

  const options = { pool, config, razorpay, mediaStore, sendEmail, scryptCost };
  authRoutes(scope, options);
  userRoutes(scope, options);
  settingsRoutes(scope, options);
  summaryRoutes(scope, options);
  orderAdminRoutes(scope, options);
  refundRoute(scope, options);
  csvRoute(scope, options);
  leadAdminRoutes(scope, options);
  reviewAdminRoutes(scope, options);
  productRoutes(scope, options);
  mediaRoutes(scope, options);
  contentRoutes(scope, options);
  await scope.register(uploadRoutes, options);
}
