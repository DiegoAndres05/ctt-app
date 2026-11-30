// Playwright helpers: native 1920x1080 sessions, one signed-in context per role.
// Signed-in state is cached per role (tutorials/.auth/, git-ignored, local test accounts
// only) so dozens of recordings do not hit Supabase Auth's sign-in rate limit.
import { chromium } from 'playwright';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { config, assertLocal, demoPassword, ROOT, ensureDir } from './config.mjs';

const AUTH_DIR = join(ROOT, '.auth');
const AUTH_TTL_MS = 30 * 60 * 1000;

export async function launch() {
  assertLocal(config.app.baseUrl);
  // Full Chromium in new headless mode (not the headless shell): it honours the locale
  // for native widgets, so date inputs render dd/mm/aaaa as a Latin American user sees.
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: [`--lang=${config.app.locale}`] });
  const { context, page } = await newSession(browser);
  return { browser, context, page };
}

function contextOptions(storageState) {
  return {
    viewport: { width: config.video.width, height: config.video.height },
    deviceScaleFactor: 1,
    locale: config.app.locale,
    timezoneId: config.app.timezoneId,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
    acceptDownloads: true,
    ...(storageState ? { storageState } : {}),
  };
}

export async function newSession(browser, role) {
  const cache = role ? join(AUTH_DIR, `${role}.json`) : null;
  const fresh = cache && existsSync(cache) && Date.now() - statSync(cache).mtimeMs < AUTH_TTL_MS;
  const context = await browser.newContext(contextOptions(fresh ? cache : undefined));
  // Block any request to non-local hosts (safety net: recordings stay local).
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    if (config.app.allowedHosts.includes(host) || host === '') return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  if (role) await signIn(page, role, { cache, fresh });
  return { context, page };
}

export async function signIn(page, role, { cache = join(AUTH_DIR, `${role}.json`), fresh = false } = {}) {
  const email = config.accounts[role];
  if (!email) throw new Error(`Rol sin cuenta de prueba: ${role}`);
  if (fresh) {
    await page.goto(`${config.app.baseUrl}/dashboard`, { waitUntil: 'domcontentloaded' });
    // Accept the cached session only if the profile really loaded (name in the shell).
    const name = config.accounts.names?.[role];
    const ok = await page.getByText(name, { exact: true }).first().waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false);
    if (ok && !new URL(page.url()).pathname.startsWith('/login')) return;
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear()).catch(() => {});
  }
  await page.goto(`${config.app.baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  if (new URL(page.url()).pathname.startsWith('/login')) {
    await page.getByLabel('Correo corporativo').fill(email);
    await page.getByLabel('Contraseña').fill(demoPassword());
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  }
  await page.getByText(config.accounts.names?.[role] ?? email, { exact: true }).first().waitFor({ state: 'visible', timeout: 20000 });
  ensureDir(AUTH_DIR);
  await page.context().storageState({ path: cache });
}
