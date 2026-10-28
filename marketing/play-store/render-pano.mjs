import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

// node render-pano.mjs <play|iphone|ipad> <es|en>
//   play   → 6480×1920 (Google Play 1080×1920)
//   iphone → 6480×2337 (App Store 1284×2778 / 1242×2688)
//   ipad   → 6480×1440 (App Store 2048×2732 / 2064×2752)
const dev = process.argv[2] || 'play';
const lang = process.argv[3] || 'es';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'out', 'pano', `${dev}-${lang}`);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 6600, height: 2500 }, deviceScaleFactor: 2 });
const url = 'file://' + path.join(__dirname, 'pano.html').replace(/\\/g, '/') + `#dev=${dev}&lang=${lang}`;
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.locator('.pano').screenshot({ path: path.join(OUT, 'pano@2x.png') });
await browser.close();
console.log('DONE', dev, lang);
