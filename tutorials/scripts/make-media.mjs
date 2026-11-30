// Generates fictitious demo images (no third-party photos) for catalog/blog tutorials.
import { chromium } from 'playwright';
import { join } from 'node:path';
import { ROOT, ensureDir } from './lib/config.mjs';

const out = ensureDir(join(ROOT, 'fixtures/media'));
const images = [
  ['kayak-manglar.jpg', '#0f766e', '#5eead4', 'Recorrido en kayak'],
  ['bicicleta-ciudad.jpg', '#1d4ed8', '#93c5fd', 'Ruta en bicicleta'],
  ['blog-portada.jpg', '#c2410c', '#fdba74', 'Guía de viaje'],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
for (const [file, a, b, label] of images) {
  await page.setContent(`<div style="width:1600px;height:1000px;background:linear-gradient(135deg,${a},${b});display:grid;place-items:center;font:700 96px system-ui;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.25)">
    <div style="text-align:center">${label}<div style="font-size:36px;font-weight:500;opacity:.85;margin-top:24px">Imagen de demostración · Academia</div></div></div>`);
  await page.screenshot({ path: join(out, file), type: 'jpeg', quality: 88 });
}
await browser.close();
console.log('ok');
