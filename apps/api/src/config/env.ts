import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().default('file:./data/jalrakshak.db').refine(v => /^(file:|libsql:\/\/|https:\/\/)/.test(v), 'Use a file:, libsql://, or https:// database URL.'),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
});
export function readEnv(source: Record<string, string | undefined> = process.env) {
  const env = schema.parse(source);
  if (!env.DATABASE_URL.startsWith('file:') && !env.DATABASE_AUTH_TOKEN) throw new Error('DATABASE_AUTH_TOKEN is required for a remote database.');
  if (env.NODE_ENV === 'production' && env.DATABASE_URL.startsWith('file:') && source.ALLOW_PERSISTENT_SQLITE !== 'true') throw new Error('Production requires a remote database, or explicitly configured persistent SQLite storage.');
  const origins = env.CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
  for (const origin of origins) {
    const parsed = new URL(origin);
    if (parsed.origin !== origin || (env.NODE_ENV === 'production' && parsed.protocol !== 'https:')) throw new Error('CORS_ORIGINS must contain exact origins (HTTPS in production).');
  }
  return { ...env, origins };
}
export type Env = ReturnType<typeof readEnv>;
