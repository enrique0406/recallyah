import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

const FILES = ['sample-08-hoy-text', 'sample-09-habitos-appstore', 'sample-10-habitos-zoom', 'sample-11-ligas-appstore', 'sample-12-ligas-text'];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });

for (const key of FILES) {
  const file = 'file://' + path.join(__dirname, `${key}.html`).replace(/\\/g, '/');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const target = (await page.locator('.as-slide').count()) ? '.as-slide' : '.slide';
  await page.locator(target).first().screenshot({ path: path.join(OUT, `${key}.png`) });
  console.log(`rendered ${key}`);
}

await browser.close();
console.log('DONE');
