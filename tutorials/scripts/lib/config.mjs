import { execFileSync } from 'node:child_process';
// Shared configuration, paths and safety checks for the tutorial pipeline.
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const REPO = resolve(ROOT, '..');
export const config = JSON.parse(readFileSync(join(ROOT, 'config/pipeline.config.json'), 'utf8'));

export const paths = {
  manifest: join(ROOT, 'manifest.json'),
  storyboard: (id) => join(ROOT, 'storyboards', `${id}.json`),
  audio: (id) => join(ROOT, 'audio', id),
  recording: (id) => join(ROOT, 'recordings', id),
  captions: (id) => join(ROOT, 'captions', id),
  thumbnails: join(ROOT, 'thumbnails'),
  output: join(ROOT, 'output'),
  reports: (id) => join(ROOT, 'reports', id),
  remotionPublic: (id) => join(ROOT, 'remotion', 'public', id),
  scripts: join(ROOT, 'scripts-out'),
};

export function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Refuse to drive anything that is not a local development host. */
export function assertLocal(url) {
  const host = new URL(url).hostname;
  if (!config.app.allowedHosts.includes(host)) {
    throw new Error(`Host no permitido para grabación: ${host}. Solo entornos locales.`);
  }
}

/** Test password for the local academy tenant: env var, else the fixture header. */
export function demoPassword() {
  const fromEnv = process.env[config.accounts.passwordEnv];
  if (fromEnv) return fromEnv;
  const sql = readFileSync(join(ROOT, config.accounts.passwordSource), 'utf8');
  const match = sql.match(/crypt\('([^']+)'/);
  if (!match) throw new Error('No se encontró la contraseña de prueba en el fixture.');
  return match[1];
}

/** package.json version plus the git commit recorded, e.g. "0.0.0 · 87a7280". */
export function systemVersion() {
  const pkg = readJson(resolve(ROOT, config.product.systemVersionFrom));
  try {
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ':!tutorials'], { cwd: REPO, encoding: 'utf8' }).trim();
    return `${pkg.version} · ${sha}${dirty ? '+cambios locales' : ''}`;
  } catch {
    return pkg.version;
  }
}

export function argId() {
  const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
  return id;
}

export function hasFlag(flag) {
  return process.argv.includes(flag);
}
