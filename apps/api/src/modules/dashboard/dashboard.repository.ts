import type { Database } from '../../db/client';
import type { Dashboard } from '@jalrakshak/contracts';
export function dashboardRepository(db: Database) {
  return {
    async summary(areaId?: string): Promise<Dashboard> {
      const result = await db.execute({ sql: `SELECT a.id, a.name, COUNT(i.id) AS total, SUM(CASE WHEN i.status != 'resolved' THEN 1 ELSE 0 END) AS open, SUM(CASE WHEN i.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress, SUM(CASE WHEN i.status = 'resolved' THEN 1 ELSE 0 END) AS resolved FROM areas a LEFT JOIN issues i ON i.area_id = a.id ${areaId ? 'WHERE a.id = ?' : ''} GROUP BY a.id, a.name ORDER BY a.name`, args: areaId ? [areaId] : [] });
      return {
        total: result.rows.reduce((n, r) => n + Number(r.total), 0), open: result.rows.reduce((n, r) => n + Number(r.open), 0),
        inProgress: result.rows.reduce((n, r) => n + Number(r.in_progress), 0), resolved: result.rows.reduce((n, r) => n + Number(r.resolved), 0),
        areas: result.rows.map(r => ({ areaId: String(r.id), areaName: String(r.name), open: Number(r.open), resolved: Number(r.resolved), inProgress: Number(r.in_progress) })),
      };
    },
  };
}
