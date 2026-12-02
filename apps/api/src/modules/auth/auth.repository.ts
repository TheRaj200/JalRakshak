import type { Role, User } from '@jalrakshak/contracts';
import type { Database } from '../../db/client';

export function authRepository(db: Database) {
  async function userById(id: string): Promise<User | null> {
    const row = (await db.execute({ sql: 'SELECT id, name, email, role FROM users WHERE id = ? AND active = 1', args: [id] })).rows[0];
    if (!row) return null;
    const areas = await db.execute({ sql: 'SELECT area_id FROM operator_areas WHERE user_id = ?', args: [id] });
    return { id: String(row.id), name: String(row.name), email: String(row.email), role: row.role as Role, areaIds: areas.rows.map(r => String(r.area_id)) };
  }
  return {
    userById,
    async credentials(email: string) { return (await db.execute({ sql: 'SELECT id, password_hash FROM users WHERE email = ? AND active = 1', args: [email] })).rows[0]; },
    async registrationAllowed() { return Number((await db.execute('SELECT allow_registration FROM app_settings WHERE id = 1')).rows[0]?.allow_registration) === 1; },
    async emailExists(email: string) { return (await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] })).rows.length > 0; },
    async register(id: string, name: string, email: string, passwordHash: string) {
      await db.batch([
        { sql: "INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'resident')", args: [id, name, email, passwordHash] },
        { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), id, 'user.registered', 'user', id, 'Resident account created', new Date().toISOString()] },
      ], 'write');
    },
    async saveSession(hash: string, userId: string, expires: string) {
      await db.batch([
        { sql: 'DELETE FROM sessions WHERE expires_at <= ?', args: [new Date().toISOString()] },
        { sql: 'INSERT INTO sessions VALUES (?, ?, ?)', args: [hash, userId, expires] },
      ], 'write');
    },
    async sessionUser(hash: string) {
      const row = (await db.execute({ sql: 'SELECT u.id, u.name, u.email, u.role, (SELECT json_group_array(area_id) FROM operator_areas WHERE user_id = u.id) AS area_ids FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1', args: [hash, new Date().toISOString()] })).rows[0];
      return row ? { id: String(row.id), name: String(row.name), email: String(row.email), role: row.role as Role, areaIds: JSON.parse(String(row.area_ids)) as string[] } : null;
    },
    async revoke(hash: string) { await db.execute({ sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [hash] }); },
    async operators(areaId: string) {
      const rows = await db.execute({ sql: "SELECT DISTINCT u.id, u.name FROM users u LEFT JOIN operator_areas oa ON oa.user_id = u.id WHERE u.active = 1 AND (u.role = 'admin' OR (u.role = 'operator' AND oa.area_id = ?)) ORDER BY u.name", args: [areaId] });
      return rows.rows.map(r => ({ id: String(r.id), name: String(r.name) }));
    },
  };
}
