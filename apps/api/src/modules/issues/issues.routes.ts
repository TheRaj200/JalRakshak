import { Hono } from 'hono';
import { createIssueSchema, updateIssueSchema } from '@jalrakshak/contracts';
import { validate } from '../../middleware/validate';
import { requireAuth, type AppBindings } from '../../middleware/auth';
import type { authService } from '../auth/auth.service';
import type { issuesService } from './issues.service';
import { issuesController } from './issues.controller';
export function issuesRoutes(service: ReturnType<typeof issuesService>, auth: ReturnType<typeof authService>) {
  const routes = new Hono<AppBindings>(); const controller = issuesController(service);
  routes.use('*', requireAuth(auth));
  routes.get('/', controller.list);
  routes.get('/:id', controller.detail);
  routes.post('/', validate(createIssueSchema), controller.create);
  routes.patch('/:id', validate(updateIssueSchema), controller.update);
  return routes;
}
