import { registerSchema } from '@jalrakshak/contracts';
import { connectDatabase } from './client';
import { readEnv } from '../config/env';
import { migrate } from './migrate';

// Run explicitly with a private env file; never called during server startup.
const input = registerSchema.parse({ name: process.env.ADMIN_NAME, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
const env = readEnv();
const db = await connectDatabase(env.DATABASE_URL, env.DATABASE_AUTH_TOKEN);
try {
  await migrate(db);
  const admins = await db.execute("SELECT id FROM users WHERE role = 'admin' AND active = 1");
  if (admins.rows.length) throw new Error('An active administrator already exists. Use the admin dashboard to manage additional accounts.');
  const id = crypto.randomUUID();
  const passwordHash = await Bun.password.hash(input.password, { algorithm: 'argon2id' });
  await db.batch([
    { sql: "INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'admin')", args: [id, input.name, input.email, passwordHash] },
    { sql: 'INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), id, 'admin.bootstrapped', 'user', id, 'Initial administrator created by explicit setup command', new Date().toISOString()] },
  ], 'write');
  console.log('Initial administrator created. Remove ADMIN_PASSWORD from your private setup environment.');
} finally { db.close(); }
