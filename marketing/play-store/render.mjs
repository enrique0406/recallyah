import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(__dirname, 'out', 'raw');
fs.mkdirSync(RAW, { recursive: true });

const SCALE = 2; // supersample then downscale in .NET for crisp, exact 1080x1920

// un archivo HTML por diseño (mismo orden que finalize.ps1)
const ORDER = ['hoy', 'asistente', 'gecko', 'agua', 'calendario', 'notas'];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: SCALE });

for (const key of ORDER) {
  const file = 'file://' + path.join(__dirname, `${key}.html`).replace(/\\/g, '/');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll('.phone').forEach((p) => p.classList.add('android')));
  await page.locator('.slide').first().screenshot({ path: path.join(RAW, `${key}.png`) });
  console.log(`rendered ${key}`);
}

fs.writeFileSync(path.join(RAW, 'order.json'), JSON.stringify(ORDER));
await browser.close();
console.log('DONE', ORDER.join(','));
