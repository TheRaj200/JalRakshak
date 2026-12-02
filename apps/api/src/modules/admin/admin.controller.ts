import type { Context } from 'hono';
import { saveUserSchema, saveAreaSchema, settingsSchema, qualitySchema } from '@jalrakshak/contracts';
import type { AppBindings } from '../../middleware/auth';
import type { adminService } from './admin.service';
export function adminController(service: ReturnType<typeof adminService>) {
  return {
    users: async (c: Context<AppBindings>) => c.json({ users: await service.users(c.get('user')) }),
    createUser: async (c: Context<AppBindings>) => c.json(await service.saveUser(c.get('user'), saveUserSchema.parse(await c.req.json())), 201),
    updateUser: async (c: Context<AppBindings>) => c.json(await service.saveUser(c.get('user'), saveUserSchema.parse(await c.req.json()), c.req.param('id'))),
    createArea: async (c: Context<AppBindings>) => c.json(await service.saveArea(c.get('user'), saveAreaSchema.parse(await c.req.json())), 201),
    updateArea: async (c: Context<AppBindings>) => c.json(await service.saveArea(c.get('user'), saveAreaSchema.parse(await c.req.json()), c.req.param('id'))),
    settings: async (c: Context) => c.json(await service.settings()),
    saveSettings: async (c: Context<AppBindings>) => { await service.saveSettings(c.get('user'), settingsSchema.parse(await c.req.json())); return c.json({ message: 'Settings saved.' }); },
    quality: async (c: Context<AppBindings>) => c.json({ results: await service.quality(c.get('user')) }),
    createQuality: async (c: Context<AppBindings>) => c.json(await service.createQuality(c.get('user'), qualitySchema.parse(await c.req.json())), 201),
    confirmQuality: async (c: Context<AppBindings>) => { await service.confirmQuality(c.get('user'), c.req.param('id')!); return c.json({ message: 'Lab result confirmed.' }); },
    audit: async (c: Context<AppBindings>) => c.json({ entries: await service.audit(c.get('user')) }),
  };
}
