import type { Client, InStatement } from '@libsql/client';
import type { ManagedUser, SaveUserInput, SaveAreaInput, Settings, QualityInput, QualityResult, AuditEntry } from '@jalrakshak/contracts';

function audit(actorId: string, action: string, entity: string, id: string, detail: string): InStatement {
  return { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), actorId, action, entity, id, detail, new Date().toISOString()] };
}
export function adminRepository(db: Client) {
  return {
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
    async qualityResults(): Promise<QualityResult[]> {
      const result = await db.execute('SELECT q.*, a.name AS area_name, u.name AS confirmed_name FROM water_quality_results q JOIN areas a ON a.id = q.area_id LEFT JOIN users u ON u.id = q.confirmed_by ORDER BY q.created_at DESC');
      return result.rows.map(r => ({ id: String(r.id), areaId: String(r.area_id), areaName: String(r.area_name), sampleDate: String(r.sample_date), labName: String(r.lab_name), reportReference: String(r.report_reference), finding: String(r.finding), evidenceUrl: String(r.evidence_url), status: r.status as QualityResult['status'], createdAt: String(r.created_at), confirmedAt: r.confirmed_at ? String(r.confirmed_at) : null, confirmedBy: r.confirmed_name ? String(r.confirmed_name) : null }));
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
    async auditLog(): Promise<AuditEntry[]> {
      const result = await db.execute('SELECT l.*, u.name AS actor_name FROM audit_log l JOIN users u ON u.id = l.actor_id ORDER BY l.created_at DESC, l.rowid DESC LIMIT 200');
      return result.rows.map(r => ({ id: String(r.id), actorName: String(r.actor_name), action: String(r.action), entityType: String(r.entity_type), entityId: String(r.entity_id), detail: String(r.detail), createdAt: String(r.created_at) }));
    },
  };
}
