import express, { type Express } from 'express';
import { DEV_JWT_SECRET, type Credentials } from './config.js';
import { createAuthController } from './controllers/auth.controller.js';
import { createOrderController } from './controllers/order.controller.js';
import type { Db } from './db/database.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createRequireAuth } from './middleware/require-auth.js';
import { createOrderRepository } from './repositories/order.repository.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { createOrdersRouter } from './routes/order.routes.js';
import { createAuthService } from './services/auth.service.js';
import { createOrderService, type Clock } from './services/order.service.js';

export interface AppOptions {
  /** Clock for timestamps and the "today" check on dueDate. Inject a fixed one in tests. */
  now?: Clock;
  /** Folder with the built frontend (index.html) to serve. Not served when unset. */
  staticDir?: string;
  /**
   * Token secret and the demo user. Left out: the dev-only secret and no user, so
   * sign-in always fails and every write is rejected.
   */
  auth?: { jwtSecret: string; credentials?: Credentials };
}

/** Builds the app on an open, migrated database. */
export function createApp(
  db: Db,
  { now = () => new Date(), staticDir, auth = { jwtSecret: DEV_JWT_SECRET } }: AppOptions = {},
): Express {
  const repository = createOrderRepository(db);
  const service = createOrderService({ repository, clock: now });
  const orderController = createOrderController(service, now);
  const authService = createAuthService({ ...auth, clock: now });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter(createAuthController(authService)));
  app.use('/api/orders', createOrdersRouter(orderController, createRequireAuth(authService)));
  // Unknown /api/* paths get the JSON 404 before static files are considered.
  app.use('/api', notFoundHandler);
  if (staticDir !== undefined) {
    // No SPA fallback: there is no client-side router, so other unknown paths
    // get Express's default 404.
    app.use(express.static(staticDir));
  }
  app.use(errorHandler);
  return app;
}
