import type { Database } from '../../db/client';
import type { CreateScheduleInput, Schedule } from '@jalrakshak/contracts';

export function schedulesRepository(db: Database) {
  return {
    async list(areaId?: string): Promise<Schedule[]> {
      const result = await db.execute({ sql: `SELECT s.*, a.name AS area_name FROM supply_schedules s JOIN areas a ON a.id = s.area_id WHERE s.date >= date('now', '+5 hours', '+30 minutes') ${areaId ? 'AND s.area_id = ?' : ''} ORDER BY s.date, s.start_time, a.name LIMIT 100`, args: areaId ? [areaId] : [] });
      return result.rows.map(r => ({ id: String(r.id), areaId: String(r.area_id), areaName: String(r.area_name), date: String(r.date), startTime: String(r.start_time), endTime: String(r.end_time), note: String(r.note), updatedAt: String(r.updated_at) }));
    },
    async publish(input: CreateScheduleInput, userId: string) {
      await db.batch([
        { sql: `INSERT INTO supply_schedules VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(area_id, date, start_time) DO UPDATE SET end_time = excluded.end_time, note = excluded.note, published_by = excluded.published_by, updated_at = excluded.updated_at`, args: [crypto.randomUUID(), input.areaId, input.date, input.startTime, input.endTime, input.note, userId, new Date().toISOString()] },
        { sql: "INSERT INTO audit_log SELECT ?, ?, 'schedule.published', 'schedule', id, ?, ? FROM supply_schedules WHERE area_id = ? AND date = ? AND start_time = ?", args: [crypto.randomUUID(), userId, `Supply window ${input.date} ${input.startTime}–${input.endTime} IST`, new Date().toISOString(), input.areaId, input.date, input.startTime] },
      ], 'write');
    },
    async find(id: string) { return (await db.execute({ sql: 'SELECT area_id FROM supply_schedules WHERE id = ?', args: [id] })).rows[0]; },
    async update(id: string, input: CreateScheduleInput, userId: string) {
      await db.batch([
        { sql: 'UPDATE supply_schedules SET area_id = ?, date = ?, start_time = ?, end_time = ?, note = ?, published_by = ?, updated_at = ? WHERE id = ?', args: [input.areaId, input.date, input.startTime, input.endTime, input.note, userId, new Date().toISOString(), id] },
        { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), userId, 'schedule.updated', 'schedule', id, `Supply window ${input.date} ${input.startTime}–${input.endTime} IST`, new Date().toISOString()] },
      ], 'write');
    },
    async remove(id: string, userId: string) {
      await db.batch([
        { sql: 'DELETE FROM supply_schedules WHERE id = ?', args: [id] },
        { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), userId, 'schedule.deleted', 'schedule', id, 'Supply window removed', new Date().toISOString()] },
      ], 'write');
    },
  };
}
