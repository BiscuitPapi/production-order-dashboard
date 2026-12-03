import { Router } from 'express';
import type { OrderController } from '../controllers/order.controller.js';

export function createOrdersRouter(controller: OrderController): Router {
  const router = Router();
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id', controller.updateStatus);
  return router;
}
