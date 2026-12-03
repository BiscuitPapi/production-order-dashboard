import type { Request, Response } from 'express';
import type { AuthService } from '../services/auth.service.js';
import { loginBodySchema } from '../validation/auth.schemas.js';

export interface AuthController {
  login(req: Request, res: Response): Promise<void>;
}

/** HTTP only: validate the body, call the service, send JSON. */
export function createAuthController(service: AuthService): AuthController {
  return {
    async login(req, res) {
      const { username, password } = loginBodySchema.parse(req.body);
      res.status(200).json(await service.login(username, password));
    },
  };
}
