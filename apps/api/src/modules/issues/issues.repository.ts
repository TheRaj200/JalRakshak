import type { Client, Transaction, Row, InValue } from '@libsql/client';
import type { CreateIssueInput, Issue, IssueEvent, IssueStatus, User, IssueListQuery } from '@jalrakshak/contracts';
import { pagedQuery, searchPattern } from '../../lib/pagination';

type Executor = Pick<Client | Transaction, 'execute'>;
type StoredIssue = Issue & { reporterId: string };
const selection = `SELECT i.*, a.name AS area_name, u.name AS assignee_name FROM issues i JOIN areas a ON a.id = i.area_id LEFT JOIN users u ON u.id = i.assignee_id`;
function mapIssue(r: Row): StoredIssue {
  return { id: String(r.id), reference: String(r.reference), areaId: String(r.area_id), areaName: String(r.area_name), reporterId: String(r.reporter_id), type: r.type as Issue['type'], location: String(r.location), description: String(r.description), status: r.status as IssueStatus, assigneeId: r.assignee_id ? String(r.assignee_id) : null, assigneeName: r.assignee_name ? String(r.assignee_name) : null, createdAt: String(r.created_at), updatedAt: String(r.updated_at), reportSource: 'resident', verification: 'unverified' };
}
function queries(db: Executor) {
  return {
    async find(id: string) { const row = (await db.execute({ sql: `${selection} WHERE i.id = ?`, args: [id] })).rows[0]; return row ? mapIssue(row) : null; },
    async events(id: string): Promise<IssueEvent[]> {
      const result = await db.execute({ sql: 'SELECT e.*, u.name AS actor_name FROM issue_events e JOIN users u ON u.id = e.actor_id WHERE e.issue_id = ? ORDER BY e.created_at, e.rowid', args: [id] });
      return result.rows.map(r => ({ id: String(r.id), status: r.status as IssueStatus, note: String(r.note), actorName: String(r.actor_name), createdAt: String(r.created_at) }));
    },
    async create(id: string, reference: string, input: CreateIssueInput, userId: string, now: string) {
      await db.execute({ sql: "INSERT INTO issues VALUES (?, ?, ?, ?, ?, ?, ?, 'reported', NULL, ?, ?)", args: [id, reference, input.areaId, userId, input.type, input.location, input.description, now, now] });
    },
    async update(id: string, status: IssueStatus, assigneeId: string | null, now: string) {
      await db.execute({ sql: 'UPDATE issues SET status = ?, assignee_id = ?, updated_at = ? WHERE id = ?', args: [status, assigneeId, now, id] });
    },
    async addEvent(id: string, status: IssueStatus, note: string, actorId: string, now: string) {
      await db.execute({ sql: 'INSERT INTO issue_events VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), id, status, note, actorId, now] });
      await db.execute({ sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), actorId, `issue.${status}`, 'issue', id, note, now] });
    },
  };
}
export function issuesRepository(db: Client) {
  return {
    ...queries(db),
    async list(user: User, filters: IssueListQuery) {
      const where: string[] = []; const args: InValue[] = [];
      if (user.role === 'resident') { where.push('i.reporter_id = ?'); args.push(user.id); }
      if (user.role === 'operator') { where.push('i.area_id IN (SELECT area_id FROM operator_areas WHERE user_id = ?)'); args.push(user.id); }
      if (filters.queue === 'open') where.push("i.status != 'resolved'");
      if (filters.queue === 'unassigned') where.push("i.assignee_id IS NULL AND i.status != 'resolved'");
      if (filters.areaId) { where.push('i.area_id = ?'); args.push(filters.areaId); }
      if (filters.status) { where.push('i.status = ?'); args.push(filters.status); }
      if (filters.search) { where.push("(i.reference || ' ' || i.location || ' ' || a.name || ' ' || replace(i.type, '_', ' ')) LIKE ? ESCAPE '\\'"); args.push(searchPattern(filters.search)); }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const order = { newest: 'i.created_at DESC, i.id DESC', oldest: 'i.created_at ASC, i.id ASC', updated: 'i.updated_at DESC, i.id DESC' }[filters.sort];
      const result = await pagedQuery(db, { sql: `${selection} ${clause} ORDER BY ${order}`, args }, { sql: `SELECT COUNT(*) AS total FROM issues i JOIN areas a ON a.id = i.area_id ${clause}`, args }, filters);
      return { issues: result.rows.map(mapIssue), pagination: result.pagination };
    },
    async transaction<T>(work: (repo: ReturnType<typeof queries>) => Promise<T>): Promise<T> {
      const tx = await db.transaction('write');
      try { const value = await work(queries(tx)); await tx.commit(); return value; }
      catch (error) { await tx.rollback(); throw error; }
      finally { tx.close(); }
    },
  };
}
