// Smoke de la ZONA DE MASCOTA con assets REALES portados de PR.
// Verifica: huevo idle, egg-break→nacimiento, gecko idle, interacción al clic,
// en tema claro y oscuro. Y AUDITA por red que solo se carguen los frames del
// estado activo (nunca otros tipos / temas / fases).
import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 414, height: 896 },
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();

const errors = [];
let loaded = []; // pngs de /pet/ cargados por red
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('request', (req) => {
  const u = decodeURIComponent(req.url());
  const m = u.match(/\/assets\/pet\/.*?\.png/);
  if (m && !loaded.includes(m[0])) loaded.push(m[0]);
});

await page.goto(BASE + '/', { waitUntil: 'networkidle' });

const toKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Siembra estado y navega a /habitos. days = días cumplidos; pet = override.
async function seed({ mode, days, pet }) {
  await page.evaluate(
    ({ mode, days, pet, today }) => {
      const t = new Date(today);
      const completions = [];
      for (let i = 0; i < days; i++) {
        const d = new Date(t);
        d.setDate(d.getDate() - i);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        completions.push({ id: 'c' + i, itemId: 'h1', day: k });
      }
      localStorage.setItem(
        'recallyah:v1',
        JSON.stringify({
          items: [{ id: 'h1', text: 'Tomar agua', isHabit: true, order: 0, createdAt: t.toISOString(), archived: false, target: { type: 'daily' } }],
          completions,
          notes: [],
          pet: pet ?? { eclosionado: false, tipo: null, fase: 0, nacidoEl: null, puntos: 0 },
        }),
      );
      localStorage.setItem('recallyah:theme', JSON.stringify({ accentId: 'azul', mode, name: '' }));
    },
    { mode, days, pet, today: new Date().toISOString() },
  );
  loaded = [];
  await page.goto(BASE + '/habitos', { waitUntil: 'networkidle' });
  await page.waitForSelector('.pet-stage');
}

const only = (substr) => loaded.every((u) => u.includes(substr));
const none = (substr) => loaded.every((u) => !u.includes(substr));
const count = (substr) => loaded.filter((u) => u.includes(substr)).length;
function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FALLÓ: ' + msg + '\n  loaded=' + JSON.stringify(loaded, null, 1));
}

// ---------------- HUEVO incubando: día 1 (nido) y día 2 (jump) ----------------
for (const [days, kind] of [[1, 'nest'], [2, 'idle']]) {
  for (const mode of ['light', 'dark']) {
    await seed({ mode, days });
    await page.waitForFunction(
      (k) => {
        const i = document.querySelector('.pet-sprite');
        return i && i.getAttribute('src') && i.getAttribute('src').includes('/egg/' + k + '/');
      },
      kind,
      { timeout: 5000 },
    );
    await page.waitForTimeout(400);
    const txt = await page.textContent('.pet-incubating');
    assert(txt.includes(`${days} de 3`), `incubación ${days} de 3`);
    assert(only(`/egg/${kind}/`), `huevo día ${days}: solo egg/${kind}`);
    assert(none('/gecko/'), 'huevo: NO gecko');
    // El huevo está QUIETO (idle = frame 0); al hacer clic reproduce la animación
    // sin pedir red nueva (el set ya estaba precargado).
    const before = loaded.length;
    await page.click('.pet-interactive');
    await page.waitForTimeout(500);
    assert(loaded.length === before, 'clic huevo: sin red nueva (precargado)');
    console.log(
      `✓ HUEVO día ${days} (${kind}) [${mode}] "${txt.trim()}" · egg/${kind}=${count(`/egg/${kind}/`)} · gecko=0 · clic anima OK`,
    );
    await page.screenshot({ path: `smoke-pet-egg-d${days}-${mode}.png` });
  }
}

// ---------------- GECKO NACIDO (claro y oscuro) ----------------
for (const mode of ['light', 'dark']) {
  const tema = mode === 'dark' ? 'dark' : 'light';
  await seed({ mode, days: 3, pet: { eclosionado: true, tipo: 'ninja', fase: 1, nacidoEl: new Date().toISOString(), puntos: 0 } });
  await page.waitForFunction(() => {
    const i = document.querySelector('.pet-sprite');
    return i && i.getAttribute('src') && i.getAttribute('src').includes('/gecko/ninja/');
  }, { timeout: 5000 });
  await page.waitForTimeout(600); // deja precargar idle + inter
  const name = (await page.textContent('.pet-name')).trim();
  assert(name === 'Ninja', 'nombre del gecko arriba = Ninja');
  const streak = await page.textContent('.pet-streak');
  assert(/en la app/.test(streak), 'racha de conexión "en la app"');
  assert((await page.$('.pet-progress__track')) !== null, 'barra de progreso presente');
  assert(only('/gecko/ninja/'), 'nacido: solo tipo ninja');
  assert(only(`/${tema}/`), `nacido: solo tema ${tema}`);
  assert(none('/egg/'), 'nacido: NO huevo');
  assert(none('/mago/') && none('/princesa/'), 'nacido: NO otros tipos');
  const otherTheme = tema === 'dark' ? '/light/' : '/dark/';
  assert(none(otherTheme), 'nacido: NO el otro tema');
  console.log(`✓ NACIDO [${mode}] nombre="${name}" · "${streak.trim()}" · ninja/${tema}: idle=${count(`/idle/${tema}/`)} inter=${count(`/inter/${tema}/`)} · otros=0`);
  await page.screenshot({ path: `smoke-pet-gecko-${mode}.png` });

  // Interacción al clic: pasa a frames /inter/ y vuelve a idle (sin nueva red).
  const before = loaded.length;
  await page.click('.pet-interactive');
  await page.waitForFunction(() => {
    const i = document.querySelector('.pet-sprite');
    return i && i.getAttribute('src') && i.getAttribute('src').includes('/inter/');
  }, { timeout: 3000 });
  assert(loaded.length === before, 'interacción ya estaba precargada (sin red nueva)');
  console.log(`✓ INTERACCIÓN [${mode}] → reproduce /inter/ (precargado, 0 requests nuevos)`);
}

// ---------------- EGG-BREAK → nacimiento ----------------
await seed({ mode: 'light', days: 3 }); // 3 días cumplidos, aún sin nacer
await page.waitForFunction(() => {
  const i = document.querySelector('.pet-sprite');
  return i && i.getAttribute('src') && i.getAttribute('src').includes('/egg/break/');
}, { timeout: 5000 });
console.log(`✓ EGG-BREAK reproduciéndose · egg/break=${count('/egg/break/')}`);
// Tras el break, hatchPet() → nace un gecko (idle real).
await page.waitForFunction(() => {
  const i = document.querySelector('.pet-sprite');
  return i && i.getAttribute('src') && i.getAttribute('src').includes('/gecko/');
}, { timeout: 6000 });
const nacido = await page.getAttribute('.pet-sprite', 'alt');
console.log(`✓ NACIMIENTO tras break → ${nacido}`);
await page.screenshot({ path: 'smoke-pet-break.png' });

await browser.close();

if (errors.length) {
  console.log('\n✗ ERRORES DE RUNTIME:');
  errors.forEach((e) => console.log('  ' + e));
  process.exit(1);
} else {
  console.log('\n✓ Sin errores de consola. Smoke de mascota OK.');
}
