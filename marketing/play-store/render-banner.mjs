import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(__dirname, 'out', 'raw');
fs.mkdirSync(RAW, { recursive: true });

const SCALE = 2; // supersample y luego se baja a 1024x500 exactos en finalize-banner.ps1

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: SCALE });

const file = 'file://' + path.join(__dirname, 'banner.html').replace(/\\/g, '/');
await page.goto(file, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.locator('.banner').first().screenshot({ path: path.join(RAW, 'banner.png') });

await browser.close();
console.log('DONE banner');
