import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const ports = JSON.parse(fs.readFileSync(path.join(rootDir, 'config', 'ports.json'), 'utf8'));

const baseUrl = `http://${ports.BACKEND_HOST}:${ports.BACKEND_PORT}${ports.API_PREFIX}`;
console.log(`[backend] Starting Worker on ${ports.BACKEND_HOST}:${ports.BACKEND_PORT}`);
console.log(`[backend] API Base URL: ${baseUrl}`);

const child = spawn(
  'npx',
  [
    'wrangler',
    'dev',
    'backend/src/index.ts',
    '--config',
    'wrangler.jsonc',
    '--persist-to',
    '.wrangler/state',
    '--local',
    '--ip',
    String(ports.BACKEND_HOST),
    '--port',
    String(ports.BACKEND_PORT),
  ],
  {
    cwd: rootDir,
    stdio: 'inherit',
    shell: true,
  },
);

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
