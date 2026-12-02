import type { Database } from '../../db/client';
import type { Area } from '@jalrakshak/contracts';
export function areasRepository(db: Database) {
  return {
    async list(): Promise<Area[]> { return (await db.execute('SELECT id, name, ward FROM areas ORDER BY name')).rows.map(r => ({ id: String(r.id), name: String(r.name), ward: String(r.ward) })); },
    async exists(id: string) { return (await db.execute({ sql: 'SELECT id FROM areas WHERE id = ?', args: [id] })).rows.length > 0; },
  };
}
