// Procesa el mockup nuevo: quita el fondo blanco (flood-fill desde los bordes,
// para NO tocar el texto blanco DENTRO de la pantalla), recorta y exporta webp
// de alta calidad. Resultado: teléfono "flotante" como el mockup viejo.
import sharp from 'sharp';

const SRC = process.argv[2];
const OUT = process.argv[3];
const FLIP = process.argv.includes('--flip');

const { data, info } = await sharp(SRC)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const W = info.width;
const H = info.height;
const N = W * H;

// ¿Es fondo? near-blanco y poco saturado (el frame del teléfono es oscuro, así
// que esto no lo toca; el texto blanco vive DENTRO y el flood-fill no lo alcanza).
function isBg(i) {
  const o = i * 4;
  const r = data[o], g = data[o + 1], b = data[o + 2];
  const mn = Math.min(r, g, b);
  const mx = Math.max(r, g, b);
  return mn >= 190 && mx - mn <= 22;
}

const visited = new Uint8Array(N);
const queue = new Int32Array(N);
let head = 0;
let tail = 0;
function push(i) {
  if (i < 0 || i >= N || visited[i] || !isBg(i)) return;
  visited[i] = 1;
  queue[tail++] = i;
}

// Sembrar desde todos los bordes.
for (let x = 0; x < W; x++) {
  push(x); // fila superior
  push((H - 1) * W + x); // fila inferior
}
for (let y = 0; y < H; y++) {
  push(y * W); // columna izquierda
  push(y * W + (W - 1)); // columna derecha
}

// BFS de 4 vecinos.
while (head < tail) {
  const i = queue[head++];
  const x = i % W;
  const y = (i / W) | 0;
  if (x > 0) push(i - 1);
  if (x < W - 1) push(i + 1);
  if (y > 0) push(i - W);
  if (y < H - 1) push(i + W);
}

// Aplicar transparencia al fondo + calcular bbox del contenido.
let minX = W, minY = H, maxX = 0, maxY = 0;
for (let i = 0; i < N; i++) {
  if (visited[i]) {
    data[i * 4 + 3] = 0;
  } else {
    const x = i % W;
    const y = (i / W) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}

const pad = 8;
minX = Math.max(0, minX - pad);
minY = Math.max(0, minY - pad);
maxX = Math.min(W - 1, maxX + pad);
maxY = Math.min(H - 1, maxY + pad);
const cw = maxX - minX + 1;
const ch = maxY - minY + 1;

let pipe = sharp(data, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: minX, top: minY, width: cw, height: ch });
if (FLIP) pipe = pipe.flop(); // espejo horizontal (mira hacia el otro lado)
pipe = pipe.resize({ width: 760, withoutEnlargement: true }).webp({ quality: 95, effort: 6 });

await pipe.toFile(OUT); // escribir directo (sin re-encodear → sin perder calidad)
const meta = await sharp(OUT).metadata();
console.log('OK →', OUT, meta.width + 'x' + meta.height, (meta.size / 1024).toFixed(1) + 'KB', 'flip=' + FLIP);
