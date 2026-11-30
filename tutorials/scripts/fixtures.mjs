// tutorials:fixtures — applies fixtures/academy-tenant.sql to the LOCAL Supabase database
// (docker container supabase_db_<project_id>). Idempotent and additive.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, REPO } from './lib/config.mjs';

const projectId = readFileSync(join(REPO, 'supabase/config.toml'), 'utf8').match(/project_id\s*=\s*"([^"]+)"/)[1];
const container = `supabase_db_${projectId}`;
execFileSync('docker', ['exec', '-i', container, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], {
  input: readFileSync(join(ROOT, 'fixtures/academy-tenant.sql')),
  stdio: ['pipe', 'inherit', 'inherit'],
});
console.log(`Tenant de demostración aplicado en ${container} (local).`);
