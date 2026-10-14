import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANG = process.argv[2] === 'en' ? 'en' : 'es';
const SRC = path.join(__dirname, `appstore-iphone-${LANG}`);
const RAW = path.join(__dirname, 'out', `raw-appstore-iphone-${LANG}`);
fs.mkdirSync(RAW, { recursive: true });

const SCALE = 2; // supersample, finalize.ps1 baja a 1284x2778 exactos

// mismo orden que finalize.ps1 (google-play, appstore)
const ORDER = ['hoy', 'asistente', 'gecko', 'agua', 'calendario', 'notas'];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: SCALE });

for (const key of ORDER) {
  const file = 'file://' + path.join(SRC, `${key}.html`).replace(/\\/g, '/');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // sin .android: el mockup ya es "iPhone" por defecto en styles.css
  await page.locator('.slide').first().screenshot({ path: path.join(RAW, `${key}.png`) });
  console.log(`rendered ${LANG}/${key}`);
}

fs.writeFileSync(path.join(RAW, 'order.json'), JSON.stringify(ORDER));
await browser.close();
console.log('DONE', LANG, ORDER.join(','));
