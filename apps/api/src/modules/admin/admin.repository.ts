import type { Client, InStatement, InValue } from '@libsql/client';
import type { PageQuery } from '@jalrakshak/contracts';
import { pagedQuery, searchPattern } from '../../lib/pagination';
import type { ManagedUser, SaveUserInput, SaveAreaInput, Settings, QualityInput, QualityResult, AuditEntry } from '@jalrakshak/contracts';

function audit(actorId: string, action: string, entity: string, id: string, detail: string): InStatement {
  return { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), actorId, action, entity, id, detail, new Date().toISOString()] };
}
export function adminRepository(db: Client) {
  return {
    async usersPage(query: PageQuery, role?: string, id?: string) {
      const where: string[] = []; const args: InValue[] = [];
      if (role) { where.push('u.role = ?'); args.push(role); }
      if (id) { where.push('u.id = ?'); args.push(id); }
      if (query.search) { where.push("(u.name || ' ' || u.email) LIKE ? ESCAPE '\\'"); args.push(searchPattern(query.search)); }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const result = await pagedQuery(db, { sql: `SELECT u.id, u.name, u.email, u.role, u.active, (SELECT json_group_array(area_id) FROM operator_areas WHERE user_id = u.id) AS area_ids FROM users u ${clause} ORDER BY u.name COLLATE NOCASE, u.id`, args }, { sql: `SELECT COUNT(*) AS total FROM users u ${clause}`, args }, query);
      return { users: result.rows.map(r => ({ id: String(r.id), name: String(r.name), email: String(r.email), role: r.role as ManagedUser['role'], active: Number(r.active) === 1, areaIds: JSON.parse(String(r.area_ids)) as string[] })), pagination: result.pagination };
    },
    async users(): Promise<ManagedUser[]> {
      const [users, assignments] = await Promise.all([db.execute('SELECT id, name, email, role, active FROM users ORDER BY name'), db.execute('SELECT user_id, area_id FROM operator_areas')]);
      return users.rows.map(r => ({ id: String(r.id), name: String(r.name), email: String(r.email), role: r.role as ManagedUser['role'], active: Number(r.active) === 1, areaIds: assignments.rows.filter(a => a.user_id === r.id).map(a => String(a.area_id)) }));
    },
    async saveUser(actorId: string, id: string, input: SaveUserInput, passwordHash?: string, existing = false) {
      const statements: InStatement[] = [];
      if (existing) {
        statements.push({ sql: 'UPDATE users SET name = ?, email = ?, role = ?, active = ? WHERE id = ?', args: [input.name, input.email, input.role, input.active ? 1 : 0, id] });
        if (passwordHash) statements.push({ sql: 'UPDATE users SET password_hash = ? WHERE id = ?', args: [passwordHash, id] });
        statements.push({ sql: 'DELETE FROM operator_areas WHERE user_id = ?', args: [id] });
        statements.push({ sql: 'DELETE FROM sessions WHERE user_id = ?', args: [id] });
      } else statements.push({ sql: 'INSERT INTO users (id, name, email, password_hash, role, active) VALUES (?, ?, ?, ?, ?, ?)', args: [id, input.name, input.email, passwordHash!, input.role, input.active ? 1 : 0] });
      for (const areaId of input.role === 'operator' ? [...new Set(input.areaIds)] : []) statements.push({ sql: 'INSERT INTO operator_areas VALUES (?, ?)', args: [id, areaId] });
      statements.push(audit(actorId, existing ? 'user.updated' : 'user.created', 'user', id, `${input.name}; role: ${input.role}; active: ${input.active}`));
      await db.batch(statements, 'write');
    },
    async saveArea(actorId: string, id: string, input: SaveAreaInput, existing = false) {
      await db.batch([
        existing ? { sql: 'UPDATE areas SET name = ?, ward = ? WHERE id = ?', args: [input.name, input.ward, id] } : { sql: 'INSERT INTO areas VALUES (?, ?, ?)', args: [id, input.name, input.ward] },
        audit(actorId, existing ? 'area.updated' : 'area.created', 'area', id, `${input.name}; ${input.ward}`),
      ], 'write');
    },
    async settings(): Promise<Settings> {
      const row = (await db.execute('SELECT * FROM app_settings WHERE id = 1')).rows[0]!;
      return { communityName: String(row.community_name), supportEmail: String(row.support_email), allowRegistration: Number(row.allow_registration) === 1 };
    },
    async saveSettings(actorId: string, input: Settings) {
      await db.batch([
        { sql: 'UPDATE app_settings SET community_name = ?, support_email = ?, allow_registration = ? WHERE id = 1', args: [input.communityName, input.supportEmail, input.allowRegistration ? 1 : 0] },
        audit(actorId, 'settings.updated', 'settings', '1', `Community: ${input.communityName}; resident registration: ${input.allowRegistration}`),
      ], 'write');
    },
    async qualityResults(query: PageQuery) {
      const from = 'FROM water_quality_results q JOIN areas a ON a.id = q.area_id LEFT JOIN users u ON u.id = q.confirmed_by';
      const result = await pagedQuery(db, { sql: `SELECT q.*, a.name AS area_name, u.name AS confirmed_name ${from} ORDER BY q.created_at DESC, q.id DESC`, args: [] }, `SELECT COUNT(*) AS total ${from}`, query);
      return { results: result.rows.map(r => ({ id: String(r.id), areaId: String(r.area_id), areaName: String(r.area_name), sampleDate: String(r.sample_date), labName: String(r.lab_name), reportReference: String(r.report_reference), finding: String(r.finding), evidenceUrl: String(r.evidence_url), status: r.status as QualityResult['status'], createdAt: String(r.created_at), confirmedAt: r.confirmed_at ? String(r.confirmed_at) : null, confirmedBy: r.confirmed_name ? String(r.confirmed_name) : null })), pagination: result.pagination };
    },
    async createQuality(actorId: string, id: string, input: QualityInput) {
      await db.batch([
        { sql: "INSERT INTO water_quality_results VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, NULL, NULL)", args: [id, input.areaId, input.sampleDate, input.labName, input.reportReference, input.finding, input.evidenceUrl, actorId, new Date().toISOString()] },
        audit(actorId, 'quality.created', 'quality', id, `Draft lab result: ${input.reportReference}`),
      ], 'write');
    },
    async confirmQuality(actorId: string, id: string) {
      const tx = await db.transaction('write');
      try {
        const result = await tx.execute({ sql: "UPDATE water_quality_results SET status = 'confirmed', confirmed_by = ?, confirmed_at = ? WHERE id = ? AND status = 'draft'", args: [actorId, new Date().toISOString(), id] });
        if (result.rowsAffected) await tx.execute(audit(actorId, 'quality.confirmed', 'quality', id, 'Administrator confirmed the lab result after checking its evidence.'));
        await tx.commit(); return result.rowsAffected > 0;
      } catch (e) { await tx.rollback(); throw e; } finally { tx.close(); }
    },
    async auditLog(query: PageQuery) {
      const clause = query.search ? "WHERE (l.action || ' ' || u.name || ' ' || l.detail) LIKE ? ESCAPE '\\'" : '';
      const args = query.search ? [searchPattern(query.search)] : [];
      const from = `FROM audit_log l JOIN users u ON u.id = l.actor_id ${clause}`;
      const result = await pagedQuery(db, { sql: `SELECT l.*, u.name AS actor_name ${from} ORDER BY l.created_at DESC, l.id DESC`, args }, { sql: `SELECT COUNT(*) AS total ${from}`, args }, query);
      return { entries: result.rows.map(r => ({ id: String(r.id), actorName: String(r.actor_name), action: String(r.action), entityType: String(r.entity_type), entityId: String(r.entity_id), detail: String(r.detail), createdAt: String(r.created_at) })), pagination: result.pagination };
    },
  };
}
