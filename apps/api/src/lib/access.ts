import type { User } from '@jalrakshak/contracts';
import { AppError } from './errors';

export function assertOperator(user: User) {
  if (user.role === 'resident') throw new AppError(403, 'FORBIDDEN', 'An operator account is required.');
}
export function assertAreaAccess(user: User, areaId: string) {
  assertOperator(user);
  if (user.role !== 'admin' && !user.areaIds.includes(areaId)) throw new AppError(403, 'FORBIDDEN', 'This area is not assigned to your account.');
}
