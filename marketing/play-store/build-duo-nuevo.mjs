// Genera el HTML de las laminas de App Store para iPhone Duo en el estilo NUEVO
// (equipos grandes, inclinados y "medio cortados", con dos pantallas y varias
// formas por lamina). Reutiliza las capturas en screens-duo/{outer,inner}-<lang>.
// No usa Playwright: escribe los .html y Chrome headless los fotografia.
// uso: node build-duo-nuevo.mjs <es|en> <outDir>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANG = process.argv[2] === 'en' ? 'en' : 'es';
const OUT = process.argv[3] || path.join(__dirname, 'out', `duo-nuevo-${LANG}`);
fs.mkdirSync(OUT, { recursive: true });

const KIT = __dirname;
const asset = (n) => `file://${path.join(KIT, 'assets', n)}`;
const outer = (n) => `file://${path.join(KIT, `screens-duo/outer-${LANG}`, `${n}.png`)}`;
const inner = (n) => `file://${path.join(KIT, `screens-duo/inner-${LANG}`, `${n}.png`)}`;

const COPY = {
  es: {
    brand: 'Recallyah',
    s1: { k: 'Agenda',        h: 'Tu día,<br>en <hl>orden</hl>',        chip: 'Racha de 18 días' },
    s2: { k: 'Tu mascota',    h: 'Crece con tu<br><hl>constancia</hl>', chip: 'Día 1 de 3' },
    s3: { k: 'Hábitos',       h: 'Cada hábito,<br>día por <hl>día</hl>', chip: '93% de constancia' },
    s4: { k: 'Notas rápidas', h: 'Tus ideas,<br>siempre a <hl>mano</hl>', chip: '#casa · #trabajo' },
    s5: { k: 'Progreso',      h: 'Tu constancia,<br>a la <hl>vista</hl>', chip: '¡Día marcado! +10' },
    s6: { k: 'iPhone Duo',    h: 'Dos pantallas,<br>una sola <hl>app</hl>', chip: 'Hecha para tu Duo' },
  },
  en: {
    brand: 'Recallyah',
    s1: { k: 'Agenda',      h: 'Your day,<br>in <hl>order</hl>',        chip: '18-day streak' },
    s2: { k: 'Your pet',    h: 'Grow with your<br><hl>consistency</hl>', chip: 'Day 1 of 3' },
    s3: { k: 'Habits',      h: 'Every habit,<br>day by <hl>day</hl>',    chip: '93% consistency' },
    s4: { k: 'Quick notes', h: 'Your ideas,<br>always <hl>at hand</hl>', chip: '#home · #work' },
    s5: { k: 'Progress',    h: 'Your streaks,<br>at a <hl>glance</hl>',  chip: 'Day done! +10' },
    s6: { k: 'iPhone Duo',  h: 'Two screens,<br>one <hl>app</hl>',       chip: 'Made for your Duo' },
  },
}[LANG];

// un dispositivo con marco: kind = outer|inner (distinta proporcion de pantalla)
const dev = (kind, src, style) =>
  `<div class="dev ${kind}" style="${style}"><div class="scr"><img src="${src}"></div></div>`;

// cada lamina tiene su propia "forma": angulos, que pantalla es heroe, por que
// borde se sale (medio cortado). inner = heroe grande; outer = acompanante.
const SLIDES = [
  { key: '01-hoy', bg: 'crema', c: COPY.s1, gecko: 'masco-feliz.png',
    geckoStyle: 'width:300px;right:14px;bottom:18px;transform:rotate(6deg)',
    chipStyle: 'right:72px;top:452px;transform:rotate(3deg)',
    body: dev('inner', inner('01-hoy'), 'left:120px;top:524px;width:662px;transform:rotate(-5deg)') +
          dev('outer', outer('01-hoy'), 'left:764px;top:392px;width:330px;transform:rotate(7deg)') },

  { key: '02-habitos', bg: 'dorado', c: COPY.s2, gecko: 'masco-mago3.png',
    geckoStyle: 'width:330px;left:12px;bottom:14px;transform:rotate(-3deg)',
    chipStyle: 'left:84px;top:470px;transform:rotate(-3deg)', fab: 'right:150px;bottom:360px',
    body: dev('inner', inner('02-habitos'), 'left:432px;top:548px;width:652px;transform:rotate(4deg)') +
          dev('outer', outer('02-habitos'), 'left:36px;top:566px;width:316px;transform:rotate(-7deg)') },

  { key: '03-habito', bg: 'crema', c: COPY.s3, gecko: 'masco-habitos.png',
    geckoStyle: 'width:288px;right:16px;bottom:18px;transform:rotate(4deg)',
    chipStyle: 'right:70px;top:450px;transform:rotate(4deg)',
    body: dev('inner', inner('03-habito'), 'left:150px;top:506px;width:648px;transform:rotate(5deg)') +
          dev('outer', outer('03-habito'), 'left:736px;top:636px;width:312px;transform:rotate(-7deg)') },

  { key: '04-notas', bg: 'coral', c: COPY.s4, gecko: 'gecko-leyendo.png',
    geckoStyle: 'width:300px;left:10px;bottom:12px;transform:rotate(3deg)',
    chipStyle: 'left:84px;top:470px;transform:rotate(-2deg)',
    body: dev('inner', inner('04-notas'), 'left:430px;top:520px;width:652px;transform:rotate(6deg)') +
          dev('outer', outer('04-notas'), 'left:48px;top:600px;width:320px;transform:rotate(-6deg)') },

  { key: '05-progreso', bg: 'dorado', c: COPY.s5, gecko: 'gecko-medalla.png',
    geckoStyle: 'width:316px;right:8px;bottom:10px;transform:rotate(-5deg)',
    chipStyle: 'left:84px;top:468px;transform:rotate(3deg)', fab: 'left:150px;bottom:470px',
    body: dev('inner', inner('05-progreso'), 'left:150px;top:540px;width:656px;transform:rotate(-4deg)') +
          dev('outer', outer('05-progreso'), 'left:742px;top:470px;width:304px;transform:rotate(8deg)') },

  { key: '06-duo', bg: 'coral', c: COPY.s6, gecko: 'masco-ninja.png',
    geckoStyle: 'width:290px;right:16px;bottom:16px;transform:rotate(5deg)',
    chipStyle: 'left:84px;top:470px;transform:rotate(-3deg)',
    body: dev('inner', inner('01-hoy'), 'left:388px;top:520px;width:636px;transform:rotate(3deg)') +
          dev('outer', outer('01-hoy'), 'left:60px;top:628px;width:322px;transform:rotate(-8deg)') },
];

const css = `
@import url("file://${path.join(KIT, 'fonts/fredoka.css')}");
:root{--crema:#F5EDDD;--dorado:#E8A33D;--coral:#ef5a78;--coralDeep:#8e2f4b;--navy:#2B2438;--creamText:#FDF7EC;}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:#fff}
body{font-family:'Fredoka',system-ui,sans-serif}
.slide{position:relative;width:1032px;height:1376px;overflow:hidden;isolation:isolate}
.slide.crema{background:var(--crema)} .slide.dorado{background:var(--dorado)} .slide.coral{background:var(--coral)}
.blob{position:absolute;border-radius:50%;z-index:0;filter:blur(1px)}
/* copy */
.copy{position:absolute;left:84px;top:92px;z-index:6;right:72px}
.kicker{display:inline-flex;align-items:center;gap:14px;font-weight:600;font-size:27px;letter-spacing:6px;text-transform:uppercase;margin-bottom:24px}
.kdot{width:15px;height:15px;border-radius:50%}
.headline{font-weight:600;font-size:100px;line-height:0.98;letter-spacing:-2px}
hl{font-weight:700;background:var(--dorado);color:var(--navy);padding:0 .1em;border-radius:.12em;
  box-decoration-break:clone;-webkit-box-decoration-break:clone}
.crema .headline,.crema .kicker,.dorado .headline,.dorado .kicker{color:var(--navy)}
.coral .headline,.coral .kicker{color:var(--creamText)}
.crema .kdot{background:var(--coral)} .dorado .kdot{background:var(--coralDeep)} .coral .kdot{background:var(--creamText)}
/* dispositivos */
.dev{position:absolute;z-index:3;background:var(--navy);border-radius:46px;padding:12px;
  box-shadow:0 48px 90px -22px rgba(43,36,56,.6),0 16px 30px rgba(43,36,56,.3)}
.dev .scr{position:relative;border-radius:36px;overflow:hidden;background:var(--crema)}
.dev.outer .scr{aspect-ratio:1398/2034} .dev.inner .scr{aspect-ratio:2007/2853}
.dev img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
/* isla dinamica */
.dev .scr::before{content:'';position:absolute;left:50%;top:14px;transform:translateX(-50%);
  width:84px;height:22px;border-radius:14px;background:#0a0a0a;z-index:5}
/* chip flotante */
.chip{position:absolute;z-index:7;background:var(--creamText);color:var(--coralDeep);font-weight:600;font-size:29px;
  padding:16px 30px;border-radius:100px;box-shadow:0 20px 40px -10px rgba(43,36,56,.45);display:inline-flex;gap:12px;align-items:center}
.chip i{width:14px;height:14px;border-radius:50%;background:var(--coral);display:block}
/* FAB suelto */
.fab{position:absolute;z-index:7;width:120px;height:120px;border-radius:50%;background:var(--dorado);color:var(--navy);
  display:flex;align-items:center;justify-content:center;box-shadow:0 28px 52px -14px rgba(43,36,56,.6)}
.fab svg{width:54px;height:54px}
.coral .fab{background:var(--creamText);color:var(--coral)}
/* mascota */
.gecko{position:absolute;z-index:5;filter:drop-shadow(0 18px 26px rgba(43,36,56,.32))}
/* marca */
.brand{position:absolute;left:84px;bottom:50px;z-index:8;display:flex;align-items:center;gap:16px;font-weight:600;font-size:34px}
.brand img{height:58px;width:auto;border-radius:12px}
.crema .brand,.dorado .brand{color:var(--navy)} .coral .brand{color:var(--creamText)}
`;

const page = (s) => `<!doctype html><html lang="${LANG}"><head><meta charset="utf-8"><style>${css}</style></head>
<body><section class="slide ${s.bg}">
  <div class="blob" style="width:780px;height:780px;right:-280px;bottom:-220px;background:rgba(255,255,255,.14)"></div>
  <div class="blob" style="width:360px;height:360px;left:-150px;top:540px;background:rgba(43,36,56,.06)"></div>
  <div class="copy"><div class="kicker"><span class="kdot"></span>${s.c.k}</div><div class="headline">${s.c.h}</div></div>
  ${s.body}
  <div class="chip" style="${s.chipStyle}"><i></i>${s.c.chip}</div>
  ${s.fab ? `<div class="fab" style="${s.fab}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>` : ''}
  <img class="gecko" style="${s.geckoStyle}" src="${asset(s.gecko)}">
  <div class="brand"><img src="${asset('logo-nuevo.png')}"><span>${COPY.brand}</span></div>
</section></body></html>`;

for (const s of SLIDES) {
  fs.writeFileSync(path.join(OUT, `${s.key}.html`), page(s));
}
fs.writeFileSync(path.join(OUT, 'order.json'), JSON.stringify(SLIDES.map((s) => s.key)));
console.log('HTML listo:', LANG, '->', OUT);
