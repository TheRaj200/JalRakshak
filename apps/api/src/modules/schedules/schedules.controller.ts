import type { Context } from 'hono';
import type { AppBindings } from '../../middleware/auth';
import type { schedulesService } from './schedules.service';
import { createScheduleSchema, pageQuerySchema } from '@jalrakshak/contracts';
import { z } from 'zod';
export function schedulesController(service: ReturnType<typeof schedulesService>) {
  return {
    list: async (c: Context) => c.json(await service.list(pageQuerySchema.parse(c.req.query()), c.req.query('areaId'), z.array(z.string().max(120)).max(100).optional().parse(c.req.query('areaIds')?.split(',').filter(Boolean)), c.req.query('upcoming') === '1')),
    publish: async (c: Context<AppBindings>) => { await service.publish(c.get('user'), createScheduleSchema.parse(await c.req.json())); return c.json({ message: 'Schedule published.' }, 201); },
    update: async (c: Context<AppBindings>) => { await service.publish(c.get('user'), createScheduleSchema.parse(await c.req.json()), c.req.param('id')); return c.json({ message: 'Schedule updated.' }); },
    remove: async (c: Context<AppBindings>) => { await service.remove(c.get('user'), c.req.param('id')!); return c.body(null, 204); },
  };
}
