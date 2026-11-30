// tutorials:discover — inventories the real UI per role.
// Reads the Angular route table, signs in with each academy test account, visits every
// static route, and stores: final URL (guards/redirects), page title, headings, buttons,
// links and form labels, plus a 1920x1080 screenshot. Output: reports/discovery/.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, REPO, config, ensureDir } from './lib/config.mjs';
import { launch, newSession } from './lib/browser.mjs';

function staticRoutes() {
  const src = readFileSync(join(REPO, 'src/app/app.routes.ts'), 'utf8');
  // Rebuild full paths from the nested `path:` declarations (indentation = depth).
  const lines = src.split('\n');
  const stack = [];
  const out = new Set();
  for (const line of lines) {
    const m = line.match(/^(\s*)(?:\{\s*)?path: '([^']*)'/);
    if (!m) continue;
    const depth = m[1].length;
    while (stack.length && stack.at(-1).depth >= depth) stack.pop();
    stack.push({ depth, path: m[2] });
    const full = '/' + stack.map((s) => s.path).filter(Boolean).join('/');
    if (line.includes('redirectTo') || full.includes(':') || full.includes('**')) continue;
    out.add(full.replace(/\/+/g, '/'));
  }
  return [...out].filter((p) => !['/q', '/r'].some((x) => p.startsWith(x)));
}

async function snapshot(page) {
  return page.evaluate(() => {
    const txt = (el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ');
    const main = document.querySelector('main') ?? document.body;
    return {
      title: document.title,
      headings: [...main.querySelectorAll('h1,h2,h3')].map(txt).filter(Boolean),
      buttons: [...main.querySelectorAll('button')].map(txt).filter(Boolean).slice(0, 40),
      links: [...main.querySelectorAll('a')].map(txt).filter(Boolean).slice(0, 40),
      labels: [...main.querySelectorAll('label')].map(txt).filter(Boolean).slice(0, 60),
      nav: [...document.querySelectorAll('nav a, nav button')].map(txt).filter(Boolean),
    };
  });
}

const outDir = ensureDir(join(ROOT, 'reports', 'discovery'));
const routes = staticRoutes();
const result = { generatedAt: new Date().toISOString(), baseUrl: config.app.baseUrl, routes, roles: {} };

for (const role of ['admin', 'operator', 'agent']) {
  const { browser } = await launch();
  const { page } = await newSession(browser, role);
  const shots = ensureDir(join(outDir, role));
  result.roles[role] = [];
  for (const route of routes) {
    if (['/login', '/register', '/change-password'].includes(route)) continue;
    await page.goto(config.app.baseUrl + route);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(600);
    const finalPath = new URL(page.url()).pathname;
    const snap = await snapshot(page);
    const file = route.replace(/\//g, '_').replace(/^_/, '') || 'root';
    await page.screenshot({ path: join(shots, `${file}.png`) });
    result.roles[role].push({ route, finalPath, accessible: finalPath === route, ...snap });
    console.log(`[${role}] ${route} -> ${finalPath}`);
  }
  await browser.close();
}

writeFileSync(join(outDir, 'inventory.json'), JSON.stringify(result, null, 2));
console.log(`Inventario guardado en ${join(outDir, 'inventory.json')}`);
