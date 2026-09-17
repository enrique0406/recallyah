import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ORDER = ['hoy', 'asistente', 'gecko', 'agua', 'ligas', 'notas'];
const LANGS = ['es', 'en'];
const JOBS = [
  { device: 'android', w: 1080, h: 1920, folder: 'google-play' },
  { device: 'iphone', w: 1284, h: 2778, folder: 'app-store-iphone-1284x2778', size: '1284x2778' },
  { device: 'iphone', w: 1242, h: 2688, folder: 'app-store-iphone-1242x2688', size: '1242x2688' },
  { device: 'ipad', w: 2048, h: 2732, folder: 'app-store-ipad' },
];

const OUT_ROOT = path.join(__dirname, 'out', 'store-2026');

const browser = await chromium.launch();

for (const lang of LANGS) {
  for (const spec of JOBS) {
    const dir = path.join(OUT_ROOT, lang, spec.folder);
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({
      deviceScaleFactor: 1,
      viewport: { width: spec.w + 120, height: spec.h + 120 },
    });

    for (let i = 0; i < ORDER.length; i++) {
      const key = ORDER[i];
      const qs = new URLSearchParams({ device: spec.device, lang });
      if (spec.size) qs.set('size', spec.size);
      const file = 'file://' + path.join(__dirname, `${key}.html`).replace(/\\/g, '/')
        + '?' + qs.toString();
      await page.goto(file, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const name = `${String(i + 1).padStart(2, '0')}-${key}.png`;
      await page.locator('.slide').first().screenshot({
        path: path.join(dir, name),
        type: 'png',
      });
      console.log(`${lang}/${spec.folder}/${name}`);
    }
    await page.close();
  }
}

await browser.close();

const readme = `# Recallyah — capturas de tienda

Orden: 1 Hoy · 2 Asistente · 3 Hábitos/gecko · 4 Agua · 5 Ligas · 6 Notas

es/ y en/
  google-play/                   1080×1920   Play Store · Android
  app-store-iphone-1284x2778/    1284×2778   App Store iPhone 6.7"
  app-store-iphone-1242x2688/    1242×2688   App Store iPhone 6.5"
  app-store-ipad/                2048×2732   App Store iPad 12.9"

Las de Android se arman con las capturas de iPhone y mockup Pixel.
Apple acepta 1242×2688 o 1284×2778 (o las versiones landscape).
`;
fs.writeFileSync(path.join(OUT_ROOT, 'README.txt'), readme);
console.log('DONE', OUT_ROOT);
