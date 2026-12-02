import { Hono } from 'hono';
import { loginSchema, registerSchema } from '@jalrakshak/contracts';
import { validate } from '../../middleware/validate';
import { requireAuth, type AppBindings } from '../../middleware/auth';
import { authController } from './auth.controller';
import type { authService } from './auth.service';

export function authRoutes(service: ReturnType<typeof authService>) {
  const routes = new Hono<AppBindings>();
  const controller = authController(service);
  routes.post('/login', validate(loginSchema), controller.login);
  routes.post('/register', validate(registerSchema), controller.register);
  routes.get('/me', requireAuth(service), controller.me);
  routes.post('/logout', requireAuth(service), controller.logout);
  return routes;
}
