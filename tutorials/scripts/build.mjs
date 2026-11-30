// tutorials:build <ID...> | --all — full pipeline per tutorial, strictly one at a time
// (render is CPU heavy; sequential runs keep the Mac responsive).
// Steps: narrate → record → render → validate → manifest. --from=render resumes later steps.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/config.mjs';

const args = process.argv.slice(2);
const ids = args.includes('--all')
  ? readdirSync(join(ROOT, 'storyboards')).filter((f) => /^[A-Z]+-\d+\.json$/.test(f)).map((f) => f.replace('.json', ''))
  : args.filter((a) => !a.startsWith('--'));
if (!ids.length) throw new Error('Uso: npm run tutorials:build -- <ID...> | --all');

const run = (script, id) => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', script), ...(id ? [id] : [])], { stdio: 'inherit', cwd: ROOT });
  if (r.status !== 0) throw new Error(`${script} ${id ?? ''} falló (código ${r.status})`);
};

const ALL_STEPS = ['narrate.mjs', 'record.mjs', 'render.mjs', 'validate.mjs'];
const fromArg = args.find((a) => a.startsWith('--from='));
const steps = fromArg ? ALL_STEPS.slice(ALL_STEPS.indexOf(`${fromArg.split('=')[1]}.mjs`)) : ALL_STEPS;
const failures = [];
for (const id of ids) {
  if (!existsSync(join(ROOT, 'storyboards', `${id}.json`))) {
    failures.push(`${id}: sin storyboard ejecutable`);
    continue;
  }
  console.log(`\n=== ${id} ===`);
  try {
    for (const step of steps) run(step, id);
  } catch (err) {
    failures.push(`${id}: ${err.message}`);
  }
}
run('manifest.mjs');
if (failures.length) {
  console.error('\nFallos:\n- ' + failures.join('\n- '));
  process.exit(1);
}
