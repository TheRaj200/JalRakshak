import type { Context } from 'hono';
import type { AppBindings } from '../../middleware/auth';
import type { authService } from './auth.service';
import { loginSchema, registerSchema } from '@jalrakshak/contracts';

export function authController(service: ReturnType<typeof authService>) {
  return {
    register: async (c: Context) => { await service.register(registerSchema.parse(await c.req.json())); return c.json({ message: 'Account created. You can now sign in.' }, 201); },
    login: async (c: Context) => { const input = loginSchema.parse(await c.req.json()); return c.json(await service.login(input.email, input.password)); },
    me: (c: Context<AppBindings>) => c.json({ user: c.get('user') }),
    logout: async (c: Context<AppBindings>) => { await service.logout(c.get('token')); return c.body(null, 204); },
  };
}
