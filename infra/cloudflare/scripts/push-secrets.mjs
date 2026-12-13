// Pushes the secrets in infra/cloudflare/.env to the Worker (wrangler secret bulk).
// The file is git-ignored; copy .env.example to .env and fill it in. Empty values are skipped.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const secrets = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
  const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
  if (match && match[2] !== '') secrets[match[1]] = match[2];
}
const required = ['DATABASE_URL', 'ADMIN_TOKEN', 'BETTER_AUTH_SECRET', 'IMAGE_SIGNING_SECRET', 'SMTP_URL'];
const missing = required.filter((name) => !secrets[name]);
if (missing.length > 0) {
  console.error(`Missing in .env: ${missing.join(', ')}`);
  process.exit(1);
}
const dir = mkdtempSync(join(tmpdir(), 'w2f-secrets-'));
const file = join(dir, 'secrets.json');
try {
  writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
  execFileSync('npx', ['wrangler', 'secret', 'bulk', file], { stdio: 'inherit', shell: process.platform === 'win32' });
  console.log(`Pushed ${Object.keys(secrets).length} secrets: ${Object.keys(secrets).join(', ')}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
