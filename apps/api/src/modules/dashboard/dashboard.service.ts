import type { dashboardRepository } from './dashboard.repository';
export function dashboardService(repo: ReturnType<typeof dashboardRepository>) { return { summary: (areaId?: string) => repo.summary(areaId) }; }
