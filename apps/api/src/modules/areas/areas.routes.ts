import { Hono } from 'hono';
import type { areasService } from './areas.service';
import { requireAuth, type AppBindings } from '../../middleware/auth';
import type { authService } from '../auth/auth.service';
export function areasRoutes(service: ReturnType<typeof areasService>, auth: ReturnType<typeof authService>) {
  const routes = new Hono<AppBindings>();
  // Read-only endpoints are small enough to keep their HTTP adapters next to routes.
  routes.get('/', async c => c.json({ areas: await service.list() }));
  routes.get('/:id/operators', requireAuth(auth), async c => c.json({ operators: await service.operators(c.get('user'), c.req.param('id')) }));
  return routes;
}
