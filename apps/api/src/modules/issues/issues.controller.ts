import type { Context } from 'hono';
import { createIssueSchema, updateIssueSchema, pageQuerySchema } from '@jalrakshak/contracts';
import type { AppBindings } from '../../middleware/auth';
import type { issuesService } from './issues.service';
export function issuesController(service: ReturnType<typeof issuesService>) {
  return {
    list: async (c: Context<AppBindings>) => c.json(await service.list(c.get('user'), { ...pageQuerySchema.parse(c.req.query()), areaId: c.req.query('areaId'), status: c.req.query('status') })),
    detail: async (c: Context<AppBindings>) => c.json(await service.detail(c.get('user'), c.req.param('id')!)),
    create: async (c: Context<AppBindings>) => c.json(await service.create(c.get('user'), createIssueSchema.parse(await c.req.json())), 201),
    update: async (c: Context<AppBindings>) => { await service.update(c.get('user'), c.req.param('id')!, updateIssueSchema.parse(await c.req.json())); return c.json({ message: 'Issue updated.' }); },
  };
}
