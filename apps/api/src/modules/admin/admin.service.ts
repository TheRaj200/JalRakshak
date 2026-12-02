import type { SaveUserInput, SaveAreaInput, Settings, QualityInput, User, PageQuery } from '@jalrakshak/contracts';
import type { adminRepository } from './admin.repository';
import type { areasRepository } from '../areas/areas.repository';
import { AppError } from '../../lib/errors';

export function assertAdmin(user: User) { if (user.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'An administrator account is required.'); }
export function adminService(repo: ReturnType<typeof adminRepository>, areas: ReturnType<typeof areasRepository>) {
  return {
    users: (user: User, query: PageQuery, role?: string) => { assertAdmin(user); return repo.usersPage(query, role); },
    async user(actor: User, id: string) { assertAdmin(actor); const result = await repo.usersPage({ page: 1, pageSize: 1, search: '' }, undefined, id); if (!result.users[0]) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.'); return { user: result.users[0] }; },
    settings: () => repo.settings(),
    async saveUser(actor: User, input: SaveUserInput, id?: string) {
      assertAdmin(actor);
      const users = await repo.users();
      if (id && !users.some(u => u.id === id)) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      if (users.some(u => u.email.toLowerCase() === input.email.toLowerCase() && u.id !== id)) throw new AppError(409, 'EMAIL_EXISTS', 'This email is already in use.');
      if (id === actor.id) throw new AppError(400, 'SELF_EDIT', 'Ask another administrator to change your account.');
      if (!id && !input.password) throw new AppError(400, 'PASSWORD_REQUIRED', 'Set an initial password for the new account.');
      if (input.role === 'operator') {
        if (!input.areaIds.length) throw new AppError(400, 'AREA_REQUIRED', 'Assign at least one area to the operator.');
        const allAreas = await areas.list();
        if (input.areaIds.some(areaId => !allAreas.some(a => a.id === areaId))) throw new AppError(400, 'INVALID_AREA', 'Select valid areas.');
      }
      const hash = input.password ? await Bun.password.hash(input.password, { algorithm: 'argon2id' }) : undefined;
      const userId = id ?? crypto.randomUUID();
      await repo.saveUser(actor.id, userId, input, hash, !!id);
      return { id: userId };
    },
    async saveArea(actor: User, input: SaveAreaInput, id?: string) {
      assertAdmin(actor);
      const allAreas = await areas.list();
      if (id && !allAreas.some(a => a.id === id)) throw new AppError(404, 'AREA_NOT_FOUND', 'Area not found.');
      if (allAreas.some(a => a.id !== id && a.name.toLowerCase() === input.name.toLowerCase())) throw new AppError(409, 'AREA_EXISTS', 'An area with this name already exists.');
      const areaId = id ?? crypto.randomUUID();
      await repo.saveArea(actor.id, areaId, input, !!id);
      return { id: areaId };
    },
    async saveSettings(actor: User, input: Settings) { assertAdmin(actor); await repo.saveSettings(actor.id, input); },
    quality: (actor: User, query: PageQuery) => { assertAdmin(actor); return repo.qualityResults(query); },
    async createQuality(actor: User, input: QualityInput) {
      assertAdmin(actor);
      if (!(await areas.exists(input.areaId))) throw new AppError(404, 'AREA_NOT_FOUND', 'Area not found.');
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (input.sampleDate > today) throw new AppError(400, 'FUTURE_SAMPLE', 'Sample date cannot be in the future.');
      const id = crypto.randomUUID(); await repo.createQuality(actor.id, id, input); return { id };
    },
    async confirmQuality(actor: User, id: string) { assertAdmin(actor); if (!(await repo.confirmQuality(actor.id, id))) throw new AppError(409, 'QUALITY_STATE', 'This draft no longer exists or is already confirmed.'); },
    audit: (actor: User, query: PageQuery) => { assertAdmin(actor); return repo.auditLog(query); },
  };
}
