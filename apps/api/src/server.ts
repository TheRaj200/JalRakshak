import { createApp } from './app';
import { readEnv } from './config/env';
import { connectDatabase } from './db/client';
const env = readEnv();
const db = await connectDatabase(env.DATABASE_URL, env.DATABASE_AUTH_TOKEN);
const app = createApp(db, env);
const server = Bun.serve({ hostname: '0.0.0.0', port: env.PORT, fetch: app.fetch });
console.log(`JalRakshak API: http://localhost:${server.port}/api/v1/health`);
async function shutdown() { await server.stop(); db.close(); process.exit(0); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
