import { Hono } from 'hono';
import type { dashboardService } from './dashboard.service';
export function dashboardRoutes(service: ReturnType<typeof dashboardService>) {
  return new Hono().get('/', async c => c.json(await service.summary(c.req.query('areaId'))));
}
