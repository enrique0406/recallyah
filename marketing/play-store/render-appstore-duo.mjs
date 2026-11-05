// Genera las láminas de App Store para iPhone Duo (pantalla exterior + interior).
// uso: node build-duo.mjs <es|en>
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const LANG = process.argv[2] === 'en' ? 'en' : 'es';
const KIT = '/Users/Oscar/recallyah-backend/marketing/play-store';
const SHOTS = '/private/tmp/claude-502/-Users-Oscar/d902a463-6890-44cc-ab85-e3366a44ae12/scratchpad/shots';
const OUT = process.argv[3] || `${SHOTS}/slides-${LANG}`;
fs.mkdirSync(OUT, { recursive: true });

const W = 1032, H = 1376, SCALE = 2; // 2064x2752 (iPad 13")

const outer = (n) => `file://${SHOTS}/outer-${LANG}/${n}.png`;
const inner = (n) => `file://${SHOTS}/inner-${LANG}/${n}.png`;
const asset = (n) => `file://${KIT}/assets/${n}`;

const COPY = {
  es: {
    brand: 'Recallyah',
    s1: { k: 'Agenda', h: 'Tu día,<br>en <b>orden</b>', chip: 'Racha de 18 días' },
    s2: { k: 'Tu mascota', h: 'Crece con tu<br><b>constancia</b>', chip: 'Día 1 de 3' },
    s3: { k: 'Hábitos', h: 'Cada hábito,<br>día por <b>día</b>', chip: '93% de constancia' },
    s4: { k: 'Notas rápidas', h: 'Tus ideas,<br>siempre a <b>mano</b>', chip: '#casa · #trabajo' },
    s5: { k: 'Progreso', h: 'Tu constancia,<br>a la <b>vista</b>', chip: '¡Día marcado! +10' },
    s6: { k: 'iPhone Duo', h: 'Dos pantallas,<br>una sola <b>app</b>', chip: 'Hecha para tu Duo' },
  },
  en: {
    brand: 'Recallyah',
    s1: { k: 'Agenda', h: 'Your day,<br>in <b>order</b>', chip: '18-day streak' },
    s2: { k: 'Your pet', h: 'Grow with your<br><b>consistency</b>', chip: 'Day 1 of 3' },
    s3: { k: 'Habits', h: 'Every habit,<br>day by <b>day</b>', chip: '93% consistency' },
    s4: { k: 'Quick notes', h: 'Your ideas,<br>always <b>at hand</b>', chip: '#home · #work' },
    s5: { k: 'Progress', h: 'Your streaks,<br>at a <b>glance</b>', chip: 'Day done! +10' },
    s6: { k: 'iPhone Duo', h: 'Two screens,<br>one <b>app</b>', chip: 'Made for your Duo' },
  },
}[LANG];

// dispositivos: ratio real de cada pantalla del Duo
const dev = (kind, src, style = '') =>
  `<div class="dev ${kind}" style="${style}"><div class="scr"><img src="${src}"></div></div>`;

const SLIDES = [
  { key: '01-hoy', bg: 'crema', c: COPY.s1, gecko: 'masco-feliz.png', geckoStyle: 'width:300px;right:30px;bottom:30px;transform:rotate(6deg)',
    body: dev('inner', inner('01-hoy'), 'left:56px;top:500px;width:520px;transform:rotate(-4deg)') +
          dev('outer', outer('01-hoy'), 'right:50px;top:690px;width:320px;transform:rotate(5deg)') },
  { key: '02-habitos', bg: 'dorado', c: COPY.s2, gecko: 'masco-mago3.png', geckoStyle: 'width:330px;right:20px;bottom:20px;transform:rotate(-3deg)',
    body: dev('outer', outer('02-habitos'), 'left:50%;margin-left:-230px;top:500px;width:460px;transform:rotate(4deg)') },
  { key: '03-habito', bg: 'crema', c: COPY.s3, gecko: 'masco-habitos.png', geckoStyle: 'width:290px;right:24px;bottom:24px;transform:rotate(4deg)',
    body: dev('inner', inner('03-habito'), 'left:50%;margin-left:-260px;top:490px;width:520px;transform:rotate(-3deg)') },
  { key: '04-notas', bg: 'coral', c: COPY.s4, gecko: 'gecko-leyendo.png', geckoStyle: 'width:300px;right:20px;bottom:20px;transform:rotate(3deg)',
    body: dev('outer', outer('04-notas'), 'left:50px;top:560px;width:350px;transform:rotate(-5deg)') +
          dev('inner', inner('04-notas'), 'right:40px;top:560px;width:480px;transform:rotate(4deg)') },
  { key: '05-progreso', bg: 'dorado', c: COPY.s5, gecko: 'gecko-medalla.png', geckoStyle: 'width:290px;right:24px;bottom:24px;transform:rotate(-4deg)',
    body: dev('inner', inner('05-progreso'), 'left:50%;margin-left:-250px;top:490px;width:500px;transform:rotate(3deg)') },
  { key: '06-duo', bg: 'coral', c: COPY.s6, gecko: 'masco-ninja.png', geckoStyle: 'width:290px;right:24px;bottom:24px;transform:rotate(5deg)',
    body: dev('outer', outer('01-hoy'), 'left:56px;top:640px;width:310px;transform:rotate(-3deg)') +
          dev('inner', inner('01-hoy'), 'right:50px;top:500px;width:500px;transform:rotate(2deg)') },
];

const css = `
@import url("file://${KIT}/fonts/fredoka.css");
:root{--crema:#F5EDDD;--dorado:#E8A33D;--coral:#ef5a78;--coralDeep:#8e2f4b;--navy:#2B2438;--creamText:#FDF7EC;}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Fredoka',system-ui,sans-serif;background:#222}
.slide{position:relative;width:${W}px;height:${H}px;overflow:hidden;isolation:isolate}
.slide.crema{background:var(--crema)} .slide.dorado{background:var(--dorado)} .slide.coral{background:var(--coral)}
.blob{position:absolute;border-radius:50%;z-index:0}
.copy{position:absolute;left:84px;top:96px;z-index:5;right:84px}
.kicker{display:inline-flex;align-items:center;gap:14px;font-weight:600;font-size:27px;letter-spacing:6px;text-transform:uppercase;margin-bottom:26px}
.kdot{width:15px;height:15px;border-radius:50%}
.headline{font-weight:600;font-size:104px;line-height:1;letter-spacing:-2px}
.headline b{font-weight:700}
.crema .headline,.crema .kicker,.dorado .headline,.dorado .kicker{color:var(--navy)}
.coral .headline,.coral .kicker{color:var(--creamText)}
.crema .kdot{background:var(--coral)} .dorado .kdot{background:var(--coralDeep)} .coral .kdot{background:var(--creamText)}
.dev{position:absolute;z-index:3;background:var(--navy);border-radius:46px;padding:12px;
  box-shadow:0 44px 80px -20px rgba(43,36,56,.55),0 12px 26px rgba(43,36,56,.28)}
.dev .scr{border-radius:36px;overflow:hidden;background:var(--crema)}
.dev.outer .scr{aspect-ratio:466/678} .dev.inner .scr{aspect-ratio:669/951}
.dev img{display:block;width:100%;height:100%;object-fit:cover}
.gecko{position:absolute;z-index:4}
.chip{position:absolute;z-index:6;background:var(--creamText);color:var(--coralDeep);font-weight:600;font-size:30px;
  padding:16px 30px;border-radius:100px;box-shadow:0 14px 30px rgba(43,36,56,.28);display:inline-flex;gap:12px;align-items:center}
.chip i{width:14px;height:14px;border-radius:50%;background:var(--coral);display:block}
.brand{position:absolute;left:84px;bottom:54px;z-index:6;display:flex;align-items:center;gap:14px;font-weight:600;font-size:34px}
.brand img{width:54px;height:54px;border-radius:14px}
.crema .brand,.dorado .brand{color:var(--navy)} .coral .brand{color:var(--creamText)}
`;

const page = (s) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<section class="slide ${s.bg}">
  <div class="blob" style="width:760px;height:760px;right:-260px;bottom:-200px;background:rgba(255,255,255,.14)"></div>
  <div class="blob" style="width:360px;height:360px;left:-150px;top:520px;background:rgba(43,36,56,.06)"></div>
  <div class="copy"><div class="kicker"><span class="kdot"></span>${s.c.k}</div><div class="headline">${s.c.h}</div></div>
  ${s.body}
  <div class="chip" style="right:70px;top:430px;transform:rotate(3deg)"><i></i>${s.c.chip}</div>
  <img class="gecko" style="${s.geckoStyle}" src="${asset(s.gecko)}">
  <div class="brand"><img src="${asset('recallyah-icon-512.png')}"><span>${COPY.brand}</span></div>
</section></body></html>`;

const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
const p = await ctx.newPage();
for (const s of SLIDES) {
  const f = path.join(OUT, `${s.key}.html`);
  fs.writeFileSync(f, page(s));
  await p.goto('file://' + f, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  await p.locator('.slide').screenshot({ path: path.join(OUT, `${s.key}.png`) });
  console.log('slide', LANG, s.key);
}
await browser.close();
