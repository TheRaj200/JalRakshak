import type { Database } from '../client';
import { connectDatabase } from '../client';
import { readEnv } from '../../config/env';
import { migrate } from '../migrate';

export const demoPassword = 'JalDemo@2026';
export async function seedDemo(db: Database) {
  const password = await Bun.password.hash(demoPassword, { algorithm: 'argon2id' });
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  await db.batch([
    { sql: 'INSERT OR IGNORE INTO areas VALUES (?, ?, ?)', args: ['area-shanti', 'Shanti Nagar', 'Ward 04'] },
    { sql: 'INSERT OR IGNORE INTO areas VALUES (?, ?, ?)', args: ['area-gandhi', 'Gandhi Colony', 'Ward 07'] },
    ...[
      ['resident-demo', 'Aarav Sharma', 'resident@jalrakshak.demo', 'resident'],
      ['resident-other', 'Meera Rao', 'meera@jalrakshak.demo', 'resident'],
      ['operator-demo', 'Priya Verma', 'operator@jalrakshak.demo', 'operator'],
      ['admin-demo', 'Community Admin', 'admin@jalrakshak.demo', 'admin'],
    ].map(([id, name, email, role]) => ({ sql: 'INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)', args: [id!, name!, email!, password, role!] })),
    { sql: 'INSERT OR IGNORE INTO operator_areas VALUES (?, ?)', args: ['operator-demo', 'area-shanti'] },
    { sql: 'INSERT OR IGNORE INTO operator_areas VALUES (?, ?)', args: ['operator-demo', 'area-gandhi'] },
    ...[
      ['area-shanti', '06:00', '08:00', 'Morning supply. Please store only what you need.'],
      ['area-shanti', '18:00', '19:30', 'Evening supply window.'],
      ['area-gandhi', '07:00', '09:00', 'Morning supply for all lanes.'],
      ['area-gandhi', '17:00', '18:30', 'Evening supply window.'],
    ].map(([area, start, end, note]) => ({ sql: 'INSERT OR IGNORE INTO supply_schedules VALUES (?, ?, ?, ?, ?, ?, ?, ?)', args: [`seed-${area}-${today}-${start}`, area!, today, start!, end!, note!, 'operator-demo', now.toISOString()] })),
  ], 'write');
  const samples = [
    { id: 'demo-issue-1', reference: 'JR-DEMO01', area: 'area-shanti', type: 'leak', location: 'Near the community park, Lane 3', description: 'Water is collecting around the pipe beside the park entrance.', status: 'in_progress' },
    { id: 'demo-issue-2', reference: 'JR-DEMO02', area: 'area-gandhi', type: 'low_pressure', location: 'Gandhi Colony, Block B', description: 'The water pressure was lower than usual during the morning supply.', status: 'acknowledged' },
    { id: 'demo-issue-3', reference: 'JR-DEMO03', area: 'area-shanti', type: 'missed_supply', location: 'Shanti Nagar, Lane 5', description: 'Our lane did not receive water during the published morning window.', status: 'reported' },
    { id: 'demo-issue-4', reference: 'JR-DEMO04', area: 'area-gandhi', type: 'leak', location: 'Beside the primary school', description: 'A small leak was visible near the main supply valve.', status: 'resolved' },
    { id: 'demo-issue-5', reference: 'JR-DEMO05', area: 'area-shanti', type: 'low_pressure', location: 'Shanti Nagar, Block A', description: 'Low pressure affected the upper floors during evening supply.', status: 'resolved' },
  ];
  const steps = ['reported', 'acknowledged', 'assigned', 'in_progress', 'resolved'];
  const notes = ['Resident report received. Awaiting operator review.', 'Report reviewed. Checking the affected supply line.', 'Assigned to the area operator for inspection.', 'Repair work has started. Progress will be shared here.', 'Repair completed and supply restored.'];
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const time = new Date(now.getTime() - (i + 1) * 3600_000).toISOString();
    const last = steps.indexOf(sample.status);
    await db.batch([
      { sql: 'INSERT OR IGNORE INTO issues VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', args: [sample.id, sample.reference, sample.area, 'resident-demo', sample.type, sample.location, sample.description, sample.status, last >= 2 ? 'operator-demo' : null, time, time] },
      ...steps.slice(0, last + 1).map((step, index) => ({ sql: 'INSERT OR IGNORE INTO issue_events VALUES (?, ?, ?, ?, ?, ?)', args: [`${sample.id}-event-${index}`, sample.id, step, notes[index]!, index === 0 ? 'resident-demo' : 'operator-demo', time] })),
    ], 'write');
  }
}
if (import.meta.main) {
  if (process.env.ALLOW_DEMO_SEED !== 'true' || process.env.NODE_ENV === 'production') throw new Error('Demo seed requires ALLOW_DEMO_SEED=true and a non-production environment.');
  const env = readEnv();
  if (!env.DATABASE_URL.startsWith('file:')) throw new Error('Demo seeding is restricted to local SQLite.');
  const db = await connectDatabase(env.DATABASE_URL, env.DATABASE_AUTH_TOKEN);
  try { await migrate(db); await seedDemo(db); console.log('Local demo data ready. Account details are in README.md.'); } finally { db.close(); }
}
