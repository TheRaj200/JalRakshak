import { Hono } from 'hono';
import { createScheduleSchema } from '@jalrakshak/contracts';
import { validate } from '../../middleware/validate';
import { requireAuth, type AppBindings } from '../../middleware/auth';
import type { authService } from '../auth/auth.service';
import type { schedulesService } from './schedules.service';
import { schedulesController } from './schedules.controller';
export function schedulesRoutes(service: ReturnType<typeof schedulesService>, auth: ReturnType<typeof authService>) {
  const routes = new Hono<AppBindings>(); const controller = schedulesController(service);
  routes.get('/', controller.list);
  routes.post('/', requireAuth(auth), validate(createScheduleSchema), controller.publish);
  routes.patch('/:id', requireAuth(auth), validate(createScheduleSchema), controller.update);
  routes.delete('/:id', requireAuth(auth), controller.remove);
  return routes;
}
