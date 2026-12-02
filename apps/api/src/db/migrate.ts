import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { connectDatabase, type Database } from './client';
import { readEnv } from '../config/env';

export async function migrate(db: Database) {
  await db.execute('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const directory = new URL('./migrations/', import.meta.url);
  const files = (await readdir(directory)).filter(f => f.endsWith('.sql')).sort();
  for (const name of files) {
    if ((await db.execute({ sql: 'SELECT name FROM schema_migrations WHERE name = ?', args: [name] })).rows.length) continue;
    const sql = await Bun.file(fileURLToPath(new URL(name, directory))).text();
    // Migration files deliberately contain plain DDL without triggers or semicolons in literals.
    const statements = sql.split(';').map(s => s.trim()).filter(Boolean);
    await db.batch([...statements, { sql: 'INSERT INTO schema_migrations VALUES (?, ?)', args: [name, new Date().toISOString()] }], 'write');
    console.log(`Applied ${name}`);
  }
}
if (import.meta.main) {
  const env = readEnv();
  const db = await connectDatabase(env.DATABASE_URL, env.DATABASE_AUTH_TOKEN);
  try { await migrate(db); console.log('Database migrations are up to date.'); } finally { db.close(); }
}
