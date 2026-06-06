import { chromium } from 'playwright';

const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 414, height: 896 },
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' });

// Empty state: deberían verse plantillas
await page.waitForSelector('.tpl-card', { timeout: 5000 });
console.log('✓ Rutinas: empty state con plantillas');

// Crear con FAB
await page.click('.fab');
await page.waitForSelector('.sheet');
await page.fill('.big-input', 'Ir al gym');
await page.click('.sheet .chip:has-text("Mañana")');
await page.click('.btn-primary');
await page.waitForSelector('.card-text');
const cardTxt = await page.textContent('.card-text');
console.log('✓ Crear item →', JSON.stringify(cardTxt));

// Palomear con el check
await page.click('.check');
await page.waitForSelector('.check.on');
console.log('✓ Palomear (check on)');

// Navegar a Hábitos
await page.click('text=Hábitos');
await page.waitForSelector('.progress-card');
const ring = await page.textContent('.ring-label');
console.log('✓ Hábitos: anillo de progreso =', JSON.stringify(ring));

// Navegar a Notas y capturar
await page.click('text=Notas');
await page.waitForSelector('.compose textarea');
await page.fill('.compose textarea', '# Mi día\n- comprar pan\n[] llamar a mamá #casa');
await page.click('.compose-save');
await page.waitForSelector('.note-card');
console.log('✓ Notas: captura guardada con markdown-lite');

await page.screenshot({ path: 'smoke-notas.png' });

// Volver a rutinas, screenshot del feed
await page.click('text=Rutinas');
await page.waitForSelector('.card');
await page.screenshot({ path: 'smoke-rutinas.png' });

await browser.close();

if (errors.length) {
  console.log('\n✗ ERRORES DE RUNTIME:');
  errors.forEach((e) => console.log('  ' + e));
  process.exit(1);
} else {
  console.log('\n✓ Sin errores de consola. Smoke test OK.');
}
