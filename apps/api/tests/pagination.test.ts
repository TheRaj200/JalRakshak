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
