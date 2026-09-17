import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ORDER = ['hoy', 'asistente', 'gecko', 'agua', 'ligas', 'notas'];
const LANGS = ['es', 'en'];
const TARGETS = {
  android: { w: 1080, h: 1920, folder: 'google-play', label: 'Play Store · Android' },
  iphone: { w: 1320, h: 2868, folder: 'app-store-iphone', label: 'App Store · iPhone' },
  ipad: { w: 2048, h: 2732, folder: 'app-store-ipad', label: 'App Store · iPad' },
};

const OUT_ROOT = path.join(__dirname, 'out', 'store-2026');

const browser = await chromium.launch();

for (const lang of LANGS) {
  for (const [device, spec] of Object.entries(TARGETS)) {
    const dir = path.join(OUT_ROOT, lang, spec.folder);
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({
      deviceScaleFactor: 1,
      viewport: { width: spec.w + 120, height: spec.h + 120 },
    });

    for (let i = 0; i < ORDER.length; i++) {
      const key = ORDER[i];
      const file = 'file://' + path.join(__dirname, `${key}.html`).replace(/\\/g, '/')
        + `?device=${device}&lang=${lang}`;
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

const readme = `# Recallyah — capturas de tienda (36)

Orden: 1 Hoy · 2 Asistente · 3 Hábitos/gecko · 4 Agua · 5 Ligas · 6 Notas

es/  español
  app-store-iphone/   1320×2868  mockup iPhone
  app-store-ipad/     2048×2732  mockup iPad
  google-play/        1080×1920  mockup Android (desde capturas iPhone)

en/  english
  (misma estructura)

Las 12 de Android se armaron con las capturas de iPhone y el mockup Pixel.
`;
fs.writeFileSync(path.join(OUT_ROOT, 'README.txt'), readme);
console.log('DONE', OUT_ROOT);
