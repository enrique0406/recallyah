// Genera public/favicon.ico (multi-tamaño) a partir del logo de marca.
// El .ico anterior era el logo por defecto de React; Google y las sugerencias
// del navegador prefieren el .ico, así que hay que rasterizar el logo real.
// Rasteriza favicon.svg (ya recorta el logo) con Chromium (Playwright) y
// empaqueta los PNG en un contenedor ICO.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const SIZES = [16, 32, 48, 64];
const svg = readFileSync('public/favicon.svg', 'utf8');
const svgDataUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const browser = await chromium.launch();
const pngs = [];
for (const s of SIZES) {
  const page = await browser.newPage({ viewport: { width: s, height: s }, deviceScaleFactor: 1 });
  await page.setContent(
    `<html><body style="margin:0"><img src="${svgDataUri}" width="${s}" height="${s}"></body></html>`,
  );
  await page.locator('img').waitFor();
  const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
  pngs.push({ size: s, buf });
  await page.close();
}
await browser.close();

// Ensamblar ICO: ICONDIR (6) + ICONDIRENTRY[n] (16 c/u) + datos PNG.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type = icon
header.writeUInt16LE(pngs.length, 4);
const entries = [];
let offset = 6 + pngs.length * 16;
for (const { size, buf } of pngs) {
  const e = Buffer.alloc(16);
  e[0] = size >= 256 ? 0 : size; // width
  e[1] = size >= 256 ? 0 : size; // height
  e[2] = 0; // palette
  e[3] = 0; // reserved
  e.writeUInt16LE(1, 4); // color planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(buf.length, 8);
  e.writeUInt32LE(offset, 12);
  entries.push(e);
  offset += buf.length;
}
const ico = Buffer.concat([header, ...entries, ...pngs.map((p) => p.buf)]);
writeFileSync('public/favicon.ico', ico);
console.log('favicon.ico generado:', ico.length, 'bytes,', pngs.map((p) => p.size + 'px').join(' '));
