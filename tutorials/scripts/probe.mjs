// Authoring helper: prints the ARIA snapshot of a screen as a given role, so storyboard
// targets use the real accessible names.  node scripts/probe.mjs <role> <path> [--shot]
import { join } from 'node:path';
import { config, ROOT, ensureDir } from './lib/config.mjs';
import { launch, newSession } from './lib/browser.mjs';

const [role, path] = process.argv.slice(2);
const { browser } = await launch();
const { page } = await newSession(browser, role);
await page.goto(config.app.baseUrl + path);
await page.waitForLoadState('networkidle').catch(() => {});
await page.waitForTimeout(800);
console.log('URL:', new URL(page.url()).pathname);
console.log(await page.locator('main').ariaSnapshot());
if (process.argv.includes('--shot')) {
  const file = join(ensureDir(join(ROOT, 'reports', 'probe')), `${role}${path.replace(/\//g, '_')}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log('shot:', file);
}
await browser.close();
