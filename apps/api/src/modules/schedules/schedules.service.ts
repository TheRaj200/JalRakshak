import type { CreateScheduleInput, User, PageQuery } from '@jalrakshak/contracts';
import type { schedulesRepository } from './schedules.repository';
import type { areasRepository } from '../areas/areas.repository';
import { assertAreaAccess } from '../../lib/access';
import { AppError } from '../../lib/errors';
export function schedulesService(repo: ReturnType<typeof schedulesRepository>, areas: ReturnType<typeof areasRepository>) {
  return {
    list: (query: PageQuery, areaId?: string, areaIds?: string[], upcoming = false) => repo.list(query, areaId, areaIds, upcoming),
    async publish(user: User, input: CreateScheduleInput, id?: string) {
      assertAreaAccess(user, input.areaId);
      if (!(await areas.exists(input.areaId))) throw new AppError(404, 'AREA_NOT_FOUND', 'Area not found.');
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (input.date < today) throw new AppError(400, 'PAST_SCHEDULE', 'Choose today or a future date.');
      if (id) {
        const old = await repo.find(id);
        if (!old) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Schedule not found.');
        assertAreaAccess(user, String(old.area_id));
        await repo.update(id, input, user.id);
      } else await repo.publish(input, user.id);
    },
    async remove(user: User, id: string) {
      if (user.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'An administrator account is required to delete a schedule.');
      if (!(await repo.find(id))) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Schedule not found.');
      await repo.remove(id, user.id);
    },
  };
}
