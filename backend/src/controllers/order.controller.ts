import type { Request, Response } from 'express';
import type { Clock, OrderService } from '../services/order.service.js';
import {
  createOrderBodySchema,
  idParamsSchema,
  listQuerySchema,
  updateStatusBodySchema,
} from '../validation/order.schemas.js';

export interface OrderController {
  list(req: Request, res: Response): void;
  getById(req: Request, res: Response): void;
  create(req: Request, res: Response): void;
  updateStatus(req: Request, res: Response): void;
}

/**
 * HTTP only: parse and validate input, call the service, send JSON.
 * Validation errors (ZodError) and domain errors propagate to the error handler.
 */
export function createOrderController(service: OrderService, now: Clock): OrderController {
  const createBodySchema = createOrderBodySchema(now);

  return {
    list(req, res) {
      const query = listQuerySchema.parse(req.query);
      const { orders, total } = service.list(query);
      res.status(200).json({
        data: orders,
        meta: { total, limit: query.limit, offset: query.offset },
      });
    },

    getById(req, res) {
      const { id } = idParamsSchema.parse(req.params);
      res.status(200).json(service.getById(id));
    },

    create(req, res) {
      const body = createBodySchema.parse(req.body);
      res.status(201).json(service.create(body));
    },

    updateStatus(req, res) {
      const { id } = idParamsSchema.parse(req.params);
      const { status } = updateStatusBodySchema.parse(req.body);
      res.status(200).json(service.changeStatus(id, status));
    },
  };
}
