import { Router, type RequestHandler } from 'express';
import type { OrderController } from '../controllers/order.controller.js';

/** Reads are public; creating an order and changing its status need `requireAuth`. */
export function createOrdersRouter(
  controller: OrderController,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  // Auth runs before validation, so an unauthenticated request never sees a 400.
  router.post('/', requireAuth, controller.create);
  router.patch('/:id', requireAuth, controller.updateStatus);
  return router;
}
