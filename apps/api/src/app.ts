import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { LibsqlError } from '@libsql/client';
import { ZodError } from 'zod';
import type { Database } from './db/client';
import type { Env } from './config/env';
import { AppError } from './lib/errors';
import { authRepository } from './modules/auth/auth.repository';
import { authService } from './modules/auth/auth.service';
import { authRoutes } from './modules/auth/auth.routes';
import { areasRepository } from './modules/areas/areas.repository';
import { areasService } from './modules/areas/areas.service';
import { areasRoutes } from './modules/areas/areas.routes';
import { schedulesRepository } from './modules/schedules/schedules.repository';
import { schedulesService } from './modules/schedules/schedules.service';
import { schedulesRoutes } from './modules/schedules/schedules.routes';
import { issuesRepository } from './modules/issues/issues.repository';
import { issuesService } from './modules/issues/issues.service';
import { issuesRoutes } from './modules/issues/issues.routes';
import { dashboardRepository } from './modules/dashboard/dashboard.repository';
import { dashboardService } from './modules/dashboard/dashboard.service';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';
import { adminRepository } from './modules/admin/admin.repository';
import { adminService } from './modules/admin/admin.service';
import { adminRoutes } from './modules/admin/admin.routes';

// Composition root: database details are injected into repositories here.
export function createApp(db: Database, env: Env) {
  const app = new Hono();
  const authRepo = authRepository(db); const auth = authService(authRepo, env.SESSION_TTL_HOURS);
  const areas = areasRepository(db);
  const administration = adminService(adminRepository(db), areas);
  app.use('*', secureHeaders());
  app.use('/api/*', cors({ origin: env.origins, allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], maxAge: 600 }));
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: c => c.json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body is too large.' } }, 413) }));
  app.use('/api/*', async (c, next) => { c.header('Cache-Control', 'no-store'); await next(); });
  app.get('/api/v1/health', async c => { await db.execute('SELECT 1'); return c.json({ status: 'ok', service: 'jalrakshak-api', database: 'connected' }); });
  app.route('/api/v1/auth', authRoutes(auth));
  app.route('/api/v1/areas', areasRoutes(areasService(areas, authRepo), auth));
  app.route('/api/v1/schedules', schedulesRoutes(schedulesService(schedulesRepository(db), areas), auth));
  app.route('/api/v1/issues', issuesRoutes(issuesService(issuesRepository(db), areas, authRepo), auth));
  app.route('/api/v1/dashboard', dashboardRoutes(dashboardService(dashboardRepository(db))));
  app.route('/api/v1/admin', adminRoutes(administration, auth));
  app.get('/api/v1/community', async c => c.json(await administration.settings()));
  app.notFound(c => c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } }, 404));
  app.onError((error, c) => {
    if (error instanceof AppError) return c.json({ error: { code: error.code, message: error.message } }, error.status);
    if (error instanceof ZodError) return c.json({ error: { code: 'VALIDATION_ERROR', message: error.issues.map(i => i.message).join(' ') } }, 400);
    if (error instanceof SyntaxError || error instanceof HTTPException && error.status === 400) return c.json({ error: { code: 'INVALID_JSON', message: 'Send a valid JSON request body.' } }, 400);
    if (error instanceof LibsqlError && error.code.startsWith('SQLITE_CONSTRAINT')) return c.json({ error: { code: 'DATA_CONFLICT', message: 'This change conflicts with an existing record. Check the values and try again.' } }, 409);
    console.error('API request failed:', error instanceof Error ? error.name : 'Unknown error');
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } }, 500);
  });
  return app;
}
