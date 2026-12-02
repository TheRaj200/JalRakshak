import { spawn } from 'bun';

// Use the currently running Bun binary, including a project-local installation.
const children = [
  spawn([process.execPath, '--env-file=.env', '--watch', 'apps/api/src/server.ts'], { stdout: 'inherit', stderr: 'inherit' }),
  spawn([process.execPath, 'run', '--cwd', 'apps/web', 'dev'], { stdout: 'inherit', stderr: 'inherit' }),
];
function stop() { for (const child of children) child.kill(); }
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('SIGTERM', () => { stop(); process.exit(0); });
const code = await Promise.race(children.map(child => child.exited));
stop();
process.exit(code);

