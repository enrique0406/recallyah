// Copia (renumerando limpio) los assets de mascota desde la app vieja (PR) a
// Recallyah. SOLO LECTURA sobre PR. Por defecto copia FASE 1 (capa 1); pasá
// otra fase como argumento para la capa 2:  node copy-pet-assets.mjs 2
//
// Origen (no se toca):  PR/Recallia/frontend/src
// Destino:              recallyah/src/assets/pet
import { readdirSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const PR = 'C:/Users/david/OneDrive/Documentos/Escritorio/PR/Recallia/frontend/src';
const DEST = 'C:/Users/david/recallyah/src/assets/pet';
const FASE = Number(process.argv[2] || 1);

// Índice numérico del frame: prioriza el número entre paréntesis "(N)";
// si no hay, el primer número del nombre (ej. "Egg jump 16.png").
const num = (s) => {
  const m = s.match(/\((\d+)\)/);
  if (m) return Number(m[1]);
  const f = s.match(/(\d+)/);
  return f ? Number(f[1]) : 0;
};

function copySet(srcDir, destDir) {
  if (!existsSync(srcDir)) {
    console.warn('  ⚠ FALTA:', srcDir);
    return 0;
  }
  const files = readdirSync(srcDir)
    .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
    .sort((a, b) => num(a) - num(b) || a.localeCompare(b));
  if (existsSync(destDir)) rmSync(destDir, { recursive: true, force: true });
  mkdirSync(destDir, { recursive: true });
  files.forEach((f, i) => copyFileSync(join(srcDir, f), join(destDir, `${i + 1}.png`)));
  return files.length;
}

const TYPES = [
  ['princesa', 'Princesa'],
  ['mago', 'Mago'],
  ['ninja', 'Ninja'],
];
const THEMES = [
  ['light', 'Modo claro'],
  ['dark', 'Modo oscuro'],
];
const STATES = [
  ['idle', 'Idle'],
  ['inter', 'Interacción'],
];

console.log(`== Copiando assets de mascota (FASE ${FASE}) ==`);

// HUEVO: solo se copia junto con la fase 1 (es independiente de la fase del gecko).
// nest = día 1 (huevo en el nido) · idle/jump = día 2 · break = día 3 (nace).
if (FASE === 1) {
  const eggNest = copySet(
    join(PR, 'assets/animacinhuevoconnido1'),
    join(DEST, 'egg/nest'),
  );
  const eggIdle = copySet(
    join(PR, 'assets/huevos/animacindehuevo3/recortadas/HUEVO'),
    join(DEST, 'egg/idle'),
  );
  const eggBreak = copySet(join(PR, 'racha/Huevo Roto'), join(DEST, 'egg/break'));
  console.log(`HUEVO  nest=${eggNest}  idle=${eggIdle}  break=${eggBreak}`);
}

// GECKO: tipo × tema × estado (solo la fase pedida).
const lagBase = join(PR, 'racha/animacion-en-lagartos');
for (const [tipoKey, tipoDir] of TYPES) {
  for (const [themeKey, themeDir] of THEMES) {
    for (const [stKey, stDir] of STATES) {
      const src = join(lagBase, tipoDir, tipoDir, themeDir, `Fase ${FASE}`, stDir);
      const dst = join(DEST, `gecko/${tipoKey}/fase${FASE}/${stKey}/${themeKey}`);
      const n = copySet(src, dst);
      console.log(`GECKO  ${tipoKey} f${FASE} ${stKey} ${themeKey} = ${n}`);
    }
  }
}
console.log('== Listo ==');
