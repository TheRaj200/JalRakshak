import { beforeAll, afterAll, expect, test } from 'bun:test';
import { connectDatabase, type Database } from '../src/db/client';
import { migrate } from '../src/db/migrate';
import { seedDemo, demoPassword } from '../src/db/seeds/demo';
import { createApp } from '../src/app';
import { readEnv } from '../src/config/env';
import { unlink } from 'node:fs/promises';

const file = `./data/pagination-${crypto.randomUUID()}.db`;
let db: Database, app: ReturnType<typeof createApp>;
const tokens: Record<string, string> = {};
const call = (path: string, role = 'admin') => app.request(`/api/v1${path}`, { headers: { Authorization: `Bearer ${tokens[role]}` } });
const data = async (path: string, role = 'admin') => { const response = await call(path, role); expect(response.status).toBe(200); return response.json(); };
beforeAll(async () => {
  db = await connectDatabase(`file:${file}`); await migrate(db); await seedDemo(db);
  app = createApp(db, readEnv({ NODE_ENV: 'test', DATABASE_URL: `file:${file}` }));
  for (const role of ['resident', 'operator', 'admin']) {
    const response = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${role}@jalrakshak.demo`, password: demoPassword }) });
    tokens[role] = (await response.json()).token;
  }
  await db.batch(Array.from({ length: 125 }, (_, i) => ({
    sql: "INSERT INTO issues VALUES (?, ?, ?, ?, 'leak', ?, 'Pagination fixture description', 'reported', NULL, ?, ?)",
    args: [`pagination-${String(i).padStart(3, '0')}`, `PAG-${i}`, i < 90 ? 'area-shanti' : 'area-gandhi', i < 120 ? 'resident-demo' : 'resident-other', `Pagination fixture ${i === 0 ? '50%_ complete' : i}`, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'],
  })), 'write');
});
afterAll(async () => { db?.close(); for (const suffix of ['', '-wal', '-shm']) await unlink(file + suffix).catch(() => {}); });

test('all reports beyond the old 100-row cap are reachable, without duplicates', async () => {
  const ids: string[] = [];
  for (let page = 1; page <= 3; page++) {
    const result = await data(`/issues?search=Pagination&pageSize=50&page=${page}`);
    expect(result.pagination).toEqual({ page, pageSize: 50, total: 125, totalPages: 3 });
    expect(result.issues.length).toBe(page === 3 ? 25 : 50);
    ids.push(...result.issues.map((i: { id: string }) => i.id));
  }
  expect(new Set(ids).size).toBe(125);
});

test('counts and search respect resident ownership and operator assignments', async () => {
  const resident = await data('/issues?search=Pagination&pageSize=1', 'resident');
  expect(resident.pagination.total).toBe(120); expect(resident.issues[0].reporterId).toBeUndefined();
  await db.execute("DELETE FROM operator_areas WHERE user_id = 'operator-demo' AND area_id = 'area-gandhi'");
  try {
    const operator = await data('/issues?search=Pagination&pageSize=1', 'operator');
    expect(operator.pagination.total).toBe(90); expect(operator.issues[0].areaId).toBe('area-shanti');
    expect((await data('/issues?search=Pagination&areaId=area-gandhi', 'operator')).pagination.total).toBe(0);
  } finally { await db.execute("INSERT INTO operator_areas VALUES ('operator-demo', 'area-gandhi')"); }
});

test('search escapes wildcard characters, filters before counting, and handles empty pages', async () => {
  expect((await data('/issues?search=50%25_')).pagination.total).toBe(1);
  expect((await data('/issues?search=Pagination&status=resolved')).pagination.total).toBe(0);
  const empty = await data('/issues?search=Pagination&page=999');
  expect(empty.issues).toEqual([]); expect(empty.pagination.total).toBe(125);
  expect((await data('/issues?search=%27%20OR%201%3D1--')).pagination.total).toBe(0);
});

test('user lookup works independently of list pages and stays admin-only', async () => {
  const users = await data('/admin/users?role=operator&pageSize=1');
  expect(users.users).toHaveLength(1); expect(users.pagination.total).toBe(1);
  const user = await data('/admin/users/resident-other'); expect(user.user.id).toBe('resident-other');
  expect((await call('/admin/users/resident-other', 'resident')).status).toBe(403);
  expect((await call('/admin/users/missing')).status).toBe(404);
});

test('schedules apply area scope before pagination; other admin lists return totals', async () => {
  const all = await data('/schedules?pageSize=1'); expect(all.schedules).toHaveLength(1); expect(all.pagination.total).toBeGreaterThan(1);
  const scoped = await data('/schedules?areaIds=area-shanti&pageSize=1'); expect(scoped.schedules[0].areaId).toBe('area-shanti');
  expect((await data('/schedules?areaIds=__none__')).pagination.total).toBe(0);
  const audit = await data('/admin/audit?pageSize=1'); expect(audit.entries.length).toBeLessThanOrEqual(1); expect(audit.pagination.pageSize).toBe(1);
  const quality = await data('/admin/quality?pageSize=1'); expect(quality.pagination.total).toBe(0);
});

test('pagination bounds are validated consistently', async () => {
  for (const path of ['/issues', '/schedules', '/admin/users', '/admin/quality', '/admin/audit']) {
    for (const query of ['page=0', 'page=-1', 'page=1.5', 'pageSize=0', 'pageSize=51', 'page=hello']) expect((await call(`${path}?${query}`)).status).toBe(400);
  }
});

test('queue filters and ordering apply before pagination and stay inside assigned areas', async () => {
  const oldest = await data('/issues?search=Pagination&sort=oldest&pageSize=1');
  const newest = await data('/issues?search=Pagination&sort=newest&pageSize=1');
  expect(oldest.issues[0].id).toBe('pagination-000'); expect(newest.issues[0].id).toBe('pagination-124');
  await db.execute("UPDATE issues SET assignee_id = 'operator-demo', status = 'assigned', updated_at = '2099-01-01T00:00:00Z' WHERE id = 'pagination-000'");
  try {
    expect((await data('/issues?search=Pagination&queue=unassigned')).pagination.total).toBe(124);
    expect((await data('/issues?search=Pagination&queue=open')).pagination.total).toBe(125);
    expect((await data('/issues?search=Pagination&sort=updated&pageSize=1')).issues[0].id).toBe('pagination-000');
    expect((await data('/issues?search=Pagination&queue=unassigned', 'resident')).pagination.total).toBe(119);
  } finally { await db.execute("UPDATE issues SET assignee_id = NULL, status = 'reported', updated_at = '2026-01-01T00:00:00Z' WHERE id = 'pagination-000'"); }
  for (const query of ['sort=invalid', 'queue=invalid', 'status=invalid']) expect((await call('/issues?' + query)).status).toBe(400);
});

test('invalid form values return controlled client errors without writes', async () => {
  const post = (path: string, body: unknown, role = 'admin', method = 'POST') => app.request('/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[role]}` }, body: JSON.stringify(body) });
  const issue = { areaId: 'area-shanti', type: 'leak', location: 'Test landmark', description: 'A valid test issue description.' };
  for (const input of [{ ...issue, location: '   ' }, { ...issue, description: 'x'.repeat(2001) }, { ...issue, areaId: '   ' }, { ...issue, type: 'invalid' }]) expect((await post('/issues', input, 'resident')).status).toBe(400);
  expect((await post('/issues', { ...issue, areaId: 'missing-area' }, 'resident')).status).toBe(404);
  expect((await post('/auth/register', { name: 'Test user', email: 'valid@example.test', password: '          ' })).status).toBe(400);
  expect((await post('/auth/register', { name: '   ', email: 'bad-email', password: 'GoodPassword123' })).status).toBe(400);
  expect((await post('/admin/areas', { name: 'Valid name', ward: '   ' })).status).toBe(400);
  expect((await post('/admin/areas', { name: 'Shanti Nagar', ward: 'Ward 04' })).status).toBe(409);
  expect((await post('/admin/settings', { communityName: 'Valid name', supportEmail: 'invalid', allowRegistration: true }, 'admin', 'PATCH')).status).toBe(400);
  expect((await post('/admin/settings', { communityName: 'Valid name', supportEmail: '', allowRegistration: 'true' }, 'admin', 'PATCH')).status).toBe(400);
  const schedule = { areaId: 'area-shanti', date: '2099-01-01', startTime: '08:00', endTime: '09:00', note: '' };
  for (const input of [{ ...schedule, date: '2099-02-30' }, { ...schedule, date: '2000-01-01' }, { ...schedule, startTime: '25:00' }, { ...schedule, endTime: '07:00' }]) expect((await post('/schedules', input)).status).toBe(400);
  const quality = { areaId: 'area-shanti', sampleDate: '2099-01-01', labName: 'Test lab', reportReference: 'TEST-01', finding: 'A synthetic finding for validation.', evidenceUrl: 'https://example.test/evidence' };
  expect((await post('/admin/quality', quality)).status).toBe(400);
  expect((await post('/admin/quality', { ...quality, sampleDate: '2020-01-01', evidenceUrl: 'javascript:alert(1)' })).status).toBe(400);
  expect((await post('/admin/users', { name: 'Test operator', email: 'test@example.test', password: 'GoodPassword123', role: 'operator', areaIds: [], active: true })).status).toBe(400);
  const badJson = await app.request('/api/v1/issues', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens.resident}` }, body: '{broken' });
  expect(badJson.status).toBe(400);
  expect((await post('/issues', { ...issue, description: 'x'.repeat(20000) }, 'resident')).status).toBe(413);
});

test('upcoming schedules exclude ended windows before slicing the first page', async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const endedDate = clock >= '00:01' ? today : new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  await db.execute("INSERT INTO areas VALUES ('schedule-test', 'Schedule test area', 'Ward test')");
  await db.batch([
    { sql: "INSERT INTO supply_schedules VALUES ('past-window', 'schedule-test', ?, '00:00', '00:01', '', 'admin-demo', ?)", args: [endedDate, new Date().toISOString()] },
    { sql: "INSERT INTO supply_schedules VALUES ('future-window', 'schedule-test', '2099-01-01', '09:00', '10:00', '', 'admin-demo', ?)", args: [new Date().toISOString()] },
  ], 'write');
  const result = await data('/schedules?areaId=schedule-test&upcoming=1&pageSize=1');
  expect(result.schedules[0].id).toBe('future-window'); expect(result.pagination.total).toBe(1);
});
