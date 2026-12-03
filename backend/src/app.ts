import express, { type Express } from 'express';
import { createOrderController } from './controllers/order.controller.js';
import type { Db } from './db/database.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createOrderRepository } from './repositories/order.repository.js';
import { healthRouter } from './routes/health.routes.js';
import { createOrdersRouter } from './routes/order.routes.js';
import { createOrderService, type Clock } from './services/order.service.js';

export interface AppOptions {
  /** Clock for timestamps and the "today" check on dueDate. Inject a fixed one in tests. */
  now?: Clock;
}

/** Builds the app on an open, migrated database. */
export function createApp(db: Db, { now = () => new Date() }: AppOptions = {}): Express {
  const repository = createOrderRepository(db);
  const service = createOrderService({ repository, clock: now });
  const orderController = createOrderController(service, now);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use('/api/health', healthRouter);
  app.use('/api/orders', createOrdersRouter(orderController));
  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
