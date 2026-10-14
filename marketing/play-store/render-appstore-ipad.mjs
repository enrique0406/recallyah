import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANG = process.argv[2] === 'en' ? 'en' : 'es';
const ONLY = process.argv[3]; // optional single key for quick iteration
const SRC = path.join(__dirname, `appstore-ipad-${LANG}`);
const RAW = path.join(__dirname, 'out', `raw-appstore-ipad-${LANG}`);
fs.mkdirSync(RAW, { recursive: true });

const SCALE = 2;
const FULL_ORDER = ['hoy', 'asistente', 'gecko', 'agua', 'calendario', 'notas'];
const ORDER = ONLY ? [ONLY] : FULL_ORDER.filter(k => fs.existsSync(path.join(SRC, `${k}.html`)));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1536, height: 2048 }, deviceScaleFactor: SCALE });

for (const key of ORDER) {
  const file = 'file://' + path.join(SRC, `${key}.html`).replace(/\\/g, '/');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.locator('.slide').first().screenshot({ path: path.join(RAW, `${key}.png`) });
  console.log(`rendered ${LANG}/${key}`);
}

if (!ONLY) fs.writeFileSync(path.join(RAW, 'order.json'), JSON.stringify(FULL_ORDER));
await browser.close();
console.log('DONE', LANG, ORDER.join(','));
