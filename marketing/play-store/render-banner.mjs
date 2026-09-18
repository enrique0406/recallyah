import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { execFileSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'out', 'google-play');
const OPT = path.join(OUT, 'banner-opciones');
fs.mkdirSync(OPT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  deviceScaleFactor: 1,
  viewport: { width: 1144, height: 620 },
});

const file = 'file://' + path.join(__dirname, 'banner.html').replace(/\\/g, '/');
await page.goto(file, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(250);

const banners = page.locator('.banner');
const n = await banners.count();
const names = [];

for (let i = 0; i < n; i++) {
  const el = banners.nth(i);
  const opt = (await el.getAttribute('data-opt')) || `opt-${i + 1}`;
  const dest = path.join(OPT, `${opt}.png`);
  await el.screenshot({ path: dest, type: 'png' });
  names.push(dest);
  console.log(opt);
}

await browser.close();

for (const png of names) {
  execFileSync('python3', ['-c', `
from PIL import Image
p = ${JSON.stringify(png)}
im = Image.open(p).convert('RGB')
if im.size != (1024, 500):
    im = im.resize((1024, 500), Image.Resampling.LANCZOS)
im.save(p, 'PNG')
print(p, im.size)
`]);
}

const official = path.join(OUT, 'feature-graphic-1024x500.png');
const pick = names.find((p) => path.basename(p) === 'b-coral.png') || names[0];
fs.copyFileSync(pick, official);
console.log('DONE', official);
