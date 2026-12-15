import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const configuration = args.findIndex((arg) => arg === '--configuration' || arg === '-c');
const target =
  configuration >= 0
    ? args[configuration + 1]
    : args.find((arg) => arg.startsWith('--configuration='))?.split('=')[1];

// Development and Docker use Angular fileReplacements with their own settings.
if (target !== 'development' && target !== 'docker') {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (
    !url ||
    !URL.canParse(url) ||
    new URL(url).protocol !== 'https:' ||
    new URL(url).origin !== url.replace(/\/$/, '') ||
    !/^sb_publishable_[\w-]+$/.test(key ?? '')
  ) {
    throw new Error(
      'Configura SUPABASE_URL (origen HTTPS) y SUPABASE_PUBLISHABLE_KEY antes de compilar.',
    );
  }
  args.push(
    '--define',
    'CTT_SUPABASE_URL=' + JSON.stringify(url),
    '--define',
    'CTT_SUPABASE_KEY=' + JSON.stringify(key),
  );
}

execFileSync(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'build', ...args], {
  stdio: 'inherit',
});
