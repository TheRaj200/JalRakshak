import type { areasRepository } from './areas.repository';
import type { authRepository } from '../auth/auth.repository';
import type { User } from '@jalrakshak/contracts';
import { assertAreaAccess } from '../../lib/access';
export function areasService(repo: ReturnType<typeof areasRepository>, auth: ReturnType<typeof authRepository>) {
  return { list: () => repo.list(), operators: (user: User, areaId: string) => { assertAreaAccess(user, areaId); return auth.operators(areaId); } };
}
