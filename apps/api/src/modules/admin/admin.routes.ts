import { Hono } from 'hono';
import { saveUserSchema, saveAreaSchema, settingsSchema, qualitySchema } from '@jalrakshak/contracts';
import { requireAuth, type AppBindings } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import type { authService } from '../auth/auth.service';
import type { adminService } from './admin.service';
import { assertAdmin } from './admin.service';
import { adminController } from './admin.controller';
export function adminRoutes(service: ReturnType<typeof adminService>, auth: ReturnType<typeof authService>) {
  const routes = new Hono<AppBindings>(); const controller = adminController(service);
  routes.use('*', requireAuth(auth));
  routes.use('*', async (c, next) => { assertAdmin(c.get('user')); await next(); });
  routes.get('/users', controller.users);
  routes.get('/users/:id', controller.user);
  routes.post('/users', validate(saveUserSchema), controller.createUser);
  routes.patch('/users/:id', validate(saveUserSchema), controller.updateUser);
  routes.post('/areas', validate(saveAreaSchema), controller.createArea);
  routes.patch('/areas/:id', validate(saveAreaSchema), controller.updateArea);
  routes.get('/settings', controller.settings);
  routes.patch('/settings', validate(settingsSchema), controller.saveSettings);
  routes.get('/quality', controller.quality);
  routes.post('/quality', validate(qualitySchema), controller.createQuality);
  routes.post('/quality/:id/confirm', controller.confirmQuality);
  routes.get('/audit', controller.audit);
  return routes;
}
