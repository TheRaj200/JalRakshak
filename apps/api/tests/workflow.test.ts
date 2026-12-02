import { beforeAll, afterAll, describe, expect, test } from 'bun:test';
import { connectDatabase, type Database } from '../src/db/client';
import { migrate } from '../src/db/migrate';
import { seedDemo, demoPassword } from '../src/db/seeds/demo';
import { createApp } from '../src/app';
import { readEnv } from '../src/config/env';
import { unlink } from 'node:fs/promises';

let db: Database; let app: ReturnType<typeof createApp>;
let resident: string; let operator: string; let admin: string; let outsider: string;
const testFile = `./data/integration-${crypto.randomUUID()}.db`;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const call = (path: string, method = 'GET', body?: unknown, token?: string) => app.request(`/api/v1${path}`, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
async function login(email: string) { const response = await call('/auth/login', 'POST', { email, password: demoPassword }); expect(response.status).toBe(200); return (await response.json()).token as string; }

beforeAll(async () => {
  db = await connectDatabase(`file:${testFile}`);
  await migrate(db); await seedDemo(db);
  app = createApp(db, readEnv({ NODE_ENV: 'test', DATABASE_URL: `file:${testFile}` }));
  resident = await login('resident@jalrakshak.demo'); operator = await login('operator@jalrakshak.demo'); admin = await login('admin@jalrakshak.demo'); outsider = await login('meera@jalrakshak.demo');
});
afterAll(async () => { db?.close(); for (const suffix of ['', '-wal', '-shm']) await unlink(testFile + suffix).catch(() => {}); });

describe('Core community workflow', () => {
  test('database health, two-area schedules, and idempotent migrations', async () => {
    await migrate(db);
    expect((await call('/health')).status).toBe(200);
    const response = await call('/schedules');
    const data = await response.json();
    expect(new Set(data.schedules.map((s: { areaId: string }) => s.areaId)).size).toBe(2);
  });
  test('resident report -> operator actions -> ordered timeline and aggregate counts', async () => {
    const before = await (await call('/dashboard?areaId=area-shanti')).json();
    const created = await call('/issues', 'POST', { areaId: 'area-shanti', type: 'leak', location: 'Test park entrance', description: 'Water has been leaking beside the park entrance.' }, resident);
    expect(created.status).toBe(201); const { id } = await created.json();
    expect((await call(`/issues/${id}`, 'GET', undefined, outsider)).status).toBe(404);
    expect((await call(`/issues/${id}`, 'PATCH', { status: 'acknowledged', note: 'Checking the report.' }, resident)).status).toBe(403);
    expect((await call(`/issues/${id}`, 'PATCH', { status: 'resolved', note: 'Skipped steps.' }, operator)).status).toBe(409);
    for (const status of ['acknowledged', 'assigned', 'in_progress', 'resolved']) {
      const response = await call(`/issues/${id}`, 'PATCH', { status, note: `Test progress: ${status}`, ...(status === 'assigned' ? { assigneeId: 'operator-demo' } : {}) }, operator);
      if (response.status !== 200) console.log(await response.clone().text());
      expect(response.status).toBe(200);
    }
    const detail = await (await call(`/issues/${id}`, 'GET', undefined, resident)).json();
    expect(detail.events.map((e: { status: string }) => e.status)).toEqual(['reported', 'acknowledged', 'assigned', 'in_progress', 'resolved']);
    expect(detail.issue.verification).toBe('unverified');
    const after = await (await call('/dashboard?areaId=area-shanti')).json();
    expect(after.open).toBe(before.open); expect(after.resolved).toBe(before.resolved + 1);
    expect(Number((await db.execute('SELECT COUNT(*) AS n FROM water_quality_results')).rows[0]!.n)).toBe(0);
    const audit = await (await call('/admin/audit', 'GET', undefined, admin)).json();
    expect(audit.entries.filter((e: { entityId: string }) => e.entityId === id)).toHaveLength(5);
  });
  test('invalid assignments leave both status and timeline unchanged', async () => {
    const response = await call('/issues/demo-issue-2', 'PATCH', { status: 'assigned', assigneeId: 'resident-demo', note: 'Invalid assignee test.' }, operator);
    expect(response.status).toBe(400);
    const detail = await (await call('/issues/demo-issue-2', 'GET', undefined, operator)).json();
    expect(detail.issue.status).toBe('acknowledged'); expect(detail.events).toHaveLength(2);
  });
  test('a failed timeline write rolls back the issue status', async () => {
    await db.execute("CREATE TRIGGER fail_test_event BEFORE INSERT ON issue_events WHEN NEW.issue_id = 'demo-issue-3' BEGIN SELECT RAISE(ABORT, 'Test rollback'); END");
    try {
      const response = await call('/issues/demo-issue-3', 'PATCH', { status: 'acknowledged', note: 'Must roll back with the event.' }, operator);
      expect(response.status).toBeGreaterThanOrEqual(400);
      const detail = await (await call('/issues/demo-issue-3', 'GET', undefined, operator)).json();
      expect(detail.issue.status).toBe('reported'); expect(detail.events).toHaveLength(1);
    } finally { await db.execute('DROP TRIGGER fail_test_event'); }
  });
  test('file-backed data survives closing and reopening the database', async () => {
    const original = await (await call('/dashboard')).json();
    db.close(); db = await connectDatabase(`file:${testFile}`);
    app = createApp(db, readEnv({ NODE_ENV: 'test', DATABASE_URL: `file:${testFile}` }));
    const restored = await (await call('/dashboard')).json();
    expect(restored).toEqual(original);
    expect((await call('/auth/me', 'GET', undefined, operator)).status).toBe(200);
    expect(Number((await db.execute('PRAGMA foreign_keys')).rows[0]!.foreign_keys)).toBe(1);
  });
  test('operators cannot access or publish outside their assigned area', async () => {
    await db.execute({ sql: 'DELETE FROM operator_areas WHERE user_id = ? AND area_id = ?', args: ['operator-demo', 'area-gandhi'] });
    expect((await call('/issues/demo-issue-2', 'GET', undefined, operator)).status).toBe(403);
    expect((await call('/schedules', 'POST', { areaId: 'area-gandhi', date: today, startTime: '10:00', endTime: '11:00', note: 'Test' }, operator)).status).toBe(403);
    const own = await (await call('/issues', 'GET', undefined, operator)).json();
    expect(own.issues.every((i: { areaId: string }) => i.areaId === 'area-shanti')).toBe(true);
    await db.execute({ sql: 'INSERT INTO operator_areas VALUES (?, ?)', args: ['operator-demo', 'area-gandhi'] });
  });
  test('invalid and unauthenticated writes are rejected', async () => {
    expect((await call('/issues', 'POST', {})).status).toBe(401);
    expect((await call('/issues', 'POST', { type: 'leak' }, resident)).status).toBe(400);
    expect((await call('/schedules', 'POST', { areaId: 'area-shanti', date: today, startTime: '08:00', endTime: '06:00' }, operator)).status).toBe(400);
    expect((await call('/admin/users', 'GET', undefined, resident)).status).toBe(403);
  });
  test('schedule create, edit, delete and audit', async () => {
    const input = { areaId: 'area-shanti', date: today, startTime: '12:00', endTime: '13:00', note: 'Additional supply.' };
    expect((await call('/schedules', 'POST', input, operator)).status).toBe(201);
    const list = await (await call('/schedules')).json();
    const slot = list.schedules.find((s: { startTime: string }) => s.startTime === '12:00');
    expect((await call(`/schedules/${slot.id}`, 'PATCH', { ...input, endTime: '13:30' }, operator)).status).toBe(200);
    expect((await call(`/schedules/${slot.id}`, 'DELETE', undefined, operator)).status).toBe(403);
    expect((await call(`/schedules/${slot.id}`, 'DELETE', undefined, admin)).status).toBe(204);
  });
});

describe('Administration and authentication', () => {
  test('registration always creates a resident, never an admin', async () => {
    const response = await call('/auth/register', 'POST', { name: 'Test Resident', email: 'new@example.test', password: demoPassword, role: 'admin' });
    expect(response.status).toBe(201);
    const token = await login('new@example.test');
    const me = await (await call('/auth/me', 'GET', undefined, token)).json();
    expect(me.user.role).toBe('resident');
    expect((await call('/admin/users', 'GET', undefined, token)).status).toBe(403);
    expect((await call('/auth/logout', 'POST', undefined, token)).status).toBe(204);
    expect((await call('/auth/me', 'GET', undefined, token)).status).toBe(401);
  });
  test('admin area/user CRUD, operator assignments, deactivation and self-protection', async () => {
    const area = await call('/admin/areas', 'POST', { name: 'Test Nagar', ward: 'Ward 09' }, admin);
    expect(area.status).toBe(201); const { id: areaId } = await area.json();
    expect((await call(`/admin/areas/${areaId}`, 'PATCH', { name: 'Test Nagar East', ward: 'Ward 09' }, admin)).status).toBe(200);
    const input = { name: 'Test Operator', email: 'new-operator@example.test', role: 'operator', areaIds: [areaId], password: demoPassword, active: true };
    const created = await call('/admin/users', 'POST', input, admin);
    expect(created.status).toBe(201); const { id } = await created.json();
    const token = await login(input.email);
    expect((await call(`/admin/users/${id}`, 'PATCH', { ...input, active: false }, admin)).status).toBe(200);
    expect((await call('/auth/me', 'GET', undefined, token)).status).toBe(401);
    expect((await call('/admin/users/admin-demo', 'PATCH', { ...input, email: 'admin@jalrakshak.demo', role: 'resident' }, admin)).status).toBe(400);
  });
  test('quality drafts require explicit admin confirmation and remain separate', async () => {
    const input = { areaId: 'area-shanti', sampleDate: today, labName: 'Test laboratory', reportReference: 'TEST-001', finding: 'Synthetic test record; not a real water-quality finding.', evidenceUrl: 'https://example.test/lab/TEST-001' };
    expect((await call('/admin/quality', 'POST', input, operator)).status).toBe(403);
    const created = await call('/admin/quality', 'POST', input, admin);
    expect(created.status).toBe(201); const { id } = await created.json();
    let list = await (await call('/admin/quality', 'GET', undefined, admin)).json();
    expect(list.results.find((r: { id: string }) => r.id === id).status).toBe('draft');
    expect((await call(`/admin/quality/${id}/confirm`, 'POST', undefined, admin)).status).toBe(200);
    expect((await call(`/admin/quality/${id}/confirm`, 'POST', undefined, admin)).status).toBe(409);
    list = await (await call('/admin/quality', 'GET', undefined, admin)).json();
    expect(list.results.find((r: { id: string }) => r.id === id).confirmedBy).toBe('Community Admin');
  });
  test('registration setting is enforced by the API', async () => {
    const settings = { communityName: 'JalRakshak Test', supportEmail: 'support@example.test', allowRegistration: false };
    expect((await call('/admin/settings', 'PATCH', settings, admin)).status).toBe(200);
    expect((await call('/auth/register', 'POST', { name: 'Blocked Registration', email: 'closed@example.test', password: demoPassword })).status).toBe(403);
    expect((await (await call('/community')).json()).communityName).toBe('JalRakshak Test');
  });
  test('expired tokens are rejected and raw tokens are not stored', async () => {
    const token = await login('resident@jalrakshak.demo');
    const sessions = await db.execute('SELECT token_hash FROM sessions');
    expect(sessions.rows.some(r => r.token_hash === token)).toBe(false);
    await db.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE user_id = 'resident-demo'");
    expect((await call('/auth/me', 'GET', undefined, token)).status).toBe(401);
  });
});
