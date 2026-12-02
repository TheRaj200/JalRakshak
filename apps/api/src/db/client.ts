import { createClient } from '@libsql/client';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export async function connectDatabase(url: string, authToken?: string) {
  if (url.startsWith('file:') && url !== 'file::memory:') await mkdir(dirname(resolve(url.slice(5))), { recursive: true });
  const db = createClient({ url, authToken: authToken || undefined, intMode: 'number' });
  await db.execute('PRAGMA foreign_keys = ON');
  return db;
}
export type { Client as Database } from '@libsql/client';
