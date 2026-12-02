import { createMiddleware } from 'hono/factory';
import type { User } from '@jalrakshak/contracts';
import type { authService } from '../modules/auth/auth.service';
import { AppError } from '../lib/errors';

export type AppBindings = { Variables: { user: User; token: string } };
export function requireAuth(auth: ReturnType<typeof authService>) {
  return createMiddleware<AppBindings>(async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const token = header.slice(7);
    c.set('user', await auth.authenticate(token));
    c.set('token', token);
    await next();
  });
}
