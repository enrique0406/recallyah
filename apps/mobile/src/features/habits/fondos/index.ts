// Fondos de la pantalla de Hábitos (spec Parte 3.2). Se construyen en HTML y CSS
// (vectores SVG animados con CSS, NO GIF) y se muestran en un WebView detrás del
// gecko. Basados en las referencias de Oscar (03-assets/fondos/*.gif,
// habitos-fondos-comparacion.png, dragon-fondo.png) + dos nuevos (playa y nevado).
// Todos se pueden usar con cualquier personaje (Oscar).
//
// Regla de adaptación (Oscar): diseño de 390×520. Ocupa TODO el ancho y se ancla
// ARRIBA; si la pantalla es más alta, abajo se rellena con el color plano del
// suelo (`floor`); si es más baja, se recorta por abajo. Nunca se estira. La
// plataforma (elipse) está al centro, al 74 % del alto (y = FONDO_FLOOR_Y): ahí
// se paran los pies del gecko, que va encima como capa propia.
// TODO(Oscar, [PENDIENTE]): cómo se desbloquean (tienda / cofre épico) y cuáles
// colores crema lisos se agregan.

export const FONDO_W = 390;
export const FONDO_H = 520;
export const FONDO_FLOOR_Y = Math.round(FONDO_H * 0.74);
const FY = FONDO_FLOOR_Y;

export type FondoId = "crema" | "bosque" | "castillo" | "pagoda" | "volcan" | "playa" | "nevado";

export interface Fondo {
  id: FondoId;
  /** Clave de traducción del nombre. */
  nameKey: string;
  /** Color plano del suelo: relleno debajo del dibujo. */
  floor: string;
  /** Fondo oscuro → textos claros encima. */
  dark: boolean;
  /** Página completa; null = fondo liso de la app (crema). */
  html: string | null;
}

// ── Utilidades ────────────────────────────────────────────────────────────────

const page = (floor: string, css: string, svg: string) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;background:${floor};overflow:hidden}
svg{display:block;width:100%;height:auto}
.c{transform-box:fill-box;transform-origin:center}
.b{transform-box:fill-box;transform-origin:bottom center}
@keyframes tw{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes glow{0%,100%{opacity:.5;transform:scale(1)}50%{opacity:.85;transform:scale(1.05)}}
@keyframes drift{from{transform:translateX(-120px)}to{transform:translateX(470px)}}
@keyframes bob{0%,100%{transform:translate(0,0)}25%{transform:translate(8px,-12px)}50%{transform:translate(-4px,-20px)}75%{transform:translate(-9px,-8px)}}
@keyframes fall{from{transform:translate(0,-30px) rotate(0)}to{transform:translate(-40px,560px) rotate(300deg)}}
@keyframes snow{from{transform:translate(0,-20px)}to{transform:translate(-25px,560px)}}
@keyframes rise{from{transform:translate(0,0);opacity:0}15%{opacity:1}to{transform:translate(12px,-260px);opacity:0}}
@keyframes puff{from{transform:translate(0,0) scale(.6);opacity:0}20%{opacity:.5}to{transform:translate(18px,-120px) scale(1.8);opacity:0}}
@keyframes sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes wave{0%,100%{transform:translateX(0)}50%{transform:translateX(-18px)}}
@keyframes flag{0%,100%{transform:scaleX(1) skewY(0)}50%{transform:scaleX(.85) skewY(-10deg)}}
@keyframes flick{0%,100%{opacity:1}45%{opacity:.75}55%{opacity:.9}}
@keyframes ring{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes fly{from{transform:translate(-40px,0)}to{transform:translate(440px,-30px)}}
@keyframes aur{0%,100%{transform:skewX(0) translateX(0);opacity:.35}50%{transform:skewX(-8deg) translateX(14px);opacity:.6}}
${css}</style></head><body>
<svg viewBox="0 0 ${FONDO_W} ${FONDO_H}" preserveAspectRatio="xMidYMin meet" xmlns="http://www.w3.org/2000/svg">
<defs>
<filter id="blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="blur6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>${svg}</svg>
</body></html>`;

/** Pseudo-azar estable (mismo dibujo siempre). */
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const stars = (n: number, color: string, maxY: number, salt = 1) =>
  Array.from({ length: n }, (_, i) => {
    const x = (rnd(i, salt) * 390).toFixed(1);
    const y = (rnd(i, salt + 7) * maxY).toFixed(1);
    const r = (0.6 + rnd(i, salt + 3) * 1.4).toFixed(1);
    const d = (rnd(i, salt + 5) * 4).toFixed(1);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" style="animation:tw ${2 + rnd(i, salt + 9) * 3}s ${d}s infinite"/>`;
  }).join("");

/** Plataforma donde se para el gecko: sombra + elipse + aro punteado que late. */
const platform = (fill: string, rim: string, ring: string) => `
<ellipse cx="195" cy="${FY + 4}" rx="96" ry="18" fill="#000" opacity=".22" filter="url(#blur6)"/>
<ellipse cx="195" cy="${FY}" rx="84" ry="15" fill="${fill}"/>
<ellipse cx="195" cy="${FY - 2}" rx="80" ry="12" fill="none" stroke="${rim}" stroke-width="1.5" opacity=".6"/>
<ellipse cx="195" cy="${FY}" rx="66" ry="9" fill="none" stroke="${ring}" stroke-width="2.2" stroke-dasharray="7 6" style="animation:ring 3s ease-in-out infinite"/>`;

/** Pino en capas (3 niveles) con tronco. */
const pine = (x: number, base: number, h: number, c: string, trunk: string, snowCap?: string) => {
  const w = h * 0.42;
  const tiers = [0, 0.3, 0.55].map((o, k) => {
    const top = base - h + h * o;
    const bw = w * (0.65 + k * 0.22);
    const bot = top + h * 0.45;
    return `<polygon points="${x - bw},${bot} ${x},${top} ${x + bw},${bot}" fill="${c}"/>${
      snowCap ? `<polygon points="${x - bw * 0.35},${top + h * 0.15} ${x},${top} ${x + bw * 0.35},${top + h * 0.15}" fill="${snowCap}"/>` : ""
    }`;
  });
  return `<rect x="${x - h * 0.04}" y="${base - h * 0.12}" width="${h * 0.08}" height="${h * 0.14}" fill="${trunk}"/>${tiers.join("")}`;
};

/** Nube esponjosa hecha de círculos. */
const cloud = (x: number, y: number, s: number, fill: string, shade: string) => `
<g transform="translate(${x} ${y}) scale(${s})">
<ellipse cx="0" cy="8" rx="44" ry="12" fill="${shade}"/>
<circle cx="-22" cy="0" r="16" fill="${fill}"/><circle cx="0" cy="-8" r="22" fill="${fill}"/><circle cx="24" cy="0" r="15" fill="${fill}"/>
<rect x="-38" y="0" width="76" height="14" rx="7" fill="${fill}"/></g>`;

// ── Mago: bosque de noche con luna, neblina y luciérnagas ─────────────────────
const BOSQUE = page(
  "#0e3330",
  `.ff{animation:bob 5s ease-in-out infinite}.mist{animation:wave 9s ease-in-out infinite}`,
  `<linearGradient id="bs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071d24"/><stop offset=".5" stop-color="#0f3a3f"/><stop offset="1" stop-color="#1f6159"/></linearGradient>
<radialGradient id="bm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d6"/><stop offset=".7" stop-color="#f6e7a6"/><stop offset="1" stop-color="#e9d58a"/></radialGradient>
<linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d8a76"/><stop offset="1" stop-color="#1b5c50"/></linearGradient>
<rect width="390" height="520" fill="url(#bs)"/>
${stars(46, "#e8f6e2", 230, 2)}
<circle class="c" cx="292" cy="98" r="96" fill="#fdf3c4" opacity=".08" style="animation:glow 6s ease-in-out infinite"/>
<circle cx="292" cy="98" r="70" fill="#fdf3c4" opacity=".14" filter="url(#blur14)"/>
<circle cx="292" cy="98" r="48" fill="url(#bm)"/>
<circle cx="276" cy="84" r="9" fill="#e6d38e" opacity=".8"/><circle cx="304" cy="112" r="12" fill="#e6d38e" opacity=".7"/><circle cx="303" cy="80" r="5" fill="#e6d38e" opacity=".8"/><circle cx="280" cy="114" r="4" fill="#e6d38e" opacity=".7"/>
<path d="M0 250 Q60 205 120 232 T240 220 T390 236 L390 330 L0 330 Z" fill="#14443f" opacity=".85"/>
${[14, 46, 80, 300, 334, 368].map((x, i) => pine(x, 300, 110 + rnd(i, 3) * 40, "#1b5a52", "#123f3a")).join("")}
<rect y="268" width="390" height="40" fill="#cfeee5" opacity=".07" filter="url(#blur6)" class="mist"/>
${[-6, 30, 64, 104, 286, 322, 356, 392].map((x, i) => pine(x, 338, 140 + rnd(i, 4) * 50, "#123f3a", "#0b2b28")).join("")}
<path d="M-10 ${FY - 32} Q195 ${FY - 70} 400 ${FY - 32} L400 520 L-10 520 Z" fill="url(#bg1)"/>
<path d="M-10 ${FY - 32} Q195 ${FY - 70} 400 ${FY - 32}" stroke="#56c2a4" stroke-width="2" fill="none" opacity=".5"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#0e3330"/>
<path d="M0 ${FY + 26} Q195 ${FY + 10} 390 ${FY + 26}" fill="#16473f"/>
${Array.from({ length: 16 }, (_, i) => {
  const x = 10 + rnd(i, 6) * 370;
  const y = FY - 26 + rnd(i, 8) * 40;
  if (Math.abs(x - 195) < 95 && y > FY - 20) return "";
  return `<path d="M${x} ${y} l3 -9 l3 9 l3 -7 l2 7" stroke="#3fae8e" stroke-width="1.6" fill="none"/>`;
}).join("")}
${platform("#2f9a80", "#8fe0c6", "#d6fff0")}
${Array.from({ length: 12 }, (_, i) => {
  const x = 20 + rnd(i, 11) * 350;
  const y = 170 + rnd(i, 12) * 170;
  return `<g class="ff" style="animation-delay:-${(rnd(i, 13) * 5).toFixed(1)}s;animation-duration:${4 + rnd(i, 14) * 3}s"><circle cx="${x}" cy="${y}" r="7" fill="#f6f2a2" opacity=".35" filter="url(#blur2)"/><circle cx="${x}" cy="${y}" r="2.4" fill="#fffbd0" style="animation:tw ${1.5 + rnd(i, 15) * 2}s infinite"/></g>`;
}).join("")}`,
);

// ── Princesa: castillo al atardecer ───────────────────────────────────────────
const CASTILLO = page(
  "#3a2264",
  `.cl{animation:drift 46s linear infinite}.fl{transform-box:fill-box;transform-origin:left center;animation:flag 1.4s ease-in-out infinite}.win{animation:flick 3s ease-in-out infinite}`,
  `<linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2580"/><stop offset=".35" stop-color="#7a3fae"/><stop offset=".6" stop-color="#d2649f"/><stop offset=".8" stop-color="#f7a39a"/><stop offset="1" stop-color="#ffd59a"/></linearGradient>
<linearGradient id="cw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b54c9"/><stop offset=".55" stop-color="#9d63d6"/><stop offset="1" stop-color="#7240b0"/></linearGradient>
<linearGradient id="cr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8fbd"/><stop offset=".5" stop-color="#f775ab"/><stop offset="1" stop-color="#d9568e"/></linearGradient>
<linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a3fa6"/><stop offset="1" stop-color="#4a2a82"/></linearGradient>
<rect width="390" height="520" fill="url(#cs)"/>
${stars(18, "#fff", 110, 3)}
<circle cx="195" cy="300" r="90" fill="#ffe2a3" opacity=".35" filter="url(#blur14)"/>
<g class="cl">${cloud(70, 70, 1, "#f9eefc", "#e2c9ef")}</g>
<g class="cl" style="animation-delay:-16s">${cloud(60, 135, 0.7, "#ffe6f0", "#f3bfd8")}</g>
<g class="cl" style="animation-delay:-30s">${cloud(80, 40, 0.55, "#f9eefc", "#e2c9ef")}</g>
<path d="M0 300 Q70 268 140 290 T280 282 T390 296 L390 360 L0 360 Z" fill="#a85aa8" opacity=".55"/>
<path d="M0 318 Q90 292 190 312 T390 306 L390 370 L0 370 Z" fill="#8a4a9c" opacity=".7"/>
<!-- castillo -->
<g>
<rect x="128" y="196" width="134" height="150" fill="url(#cw)"/>
${Array.from({ length: 9 }, (_, i) => `<rect x="${128 + i * 15}" y="188" width="10" height="10" fill="#8b54c9"/>`).join("")}
<rect x="96" y="226" width="44" height="124" fill="url(#cw)"/><rect x="250" y="226" width="44" height="124" fill="url(#cw)"/>
<polygon points="88,228 118,164 148,228" fill="url(#cr)"/><polygon points="242,228 272,164 302,228" fill="url(#cr)"/>
<rect x="168" y="150" width="54" height="196" fill="url(#cw)"/>
<polygon points="160,152 195,72 230,152" fill="url(#cr)"/>
<polygon points="160,152 195,72 195,152" fill="#ffffff" opacity=".12"/>
${[[118, 164], [272, 164], [195, 72]].map(([x, y]) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 26}" stroke="#5a2a8a" stroke-width="2"/><path class="fl" d="M${x} ${y - 26} q12 3 22 0 q-6 6 0 12 q-10 -3 -22 0 Z" fill="#ffd34d"/>`).join("")}
${[[188, 180], [188, 230], [110, 250], [264, 250], [146, 236], [232, 236]].map(([x, y], i) => `<rect class="win" x="${x}" y="${y}" width="14" height="22" rx="7" fill="#ffe08a" style="animation-delay:${i * 0.4}s"/><rect x="${x}" y="${y}" width="14" height="22" rx="7" fill="#ffe08a" opacity=".5" filter="url(#blur2)"/>`).join("")}
<path d="M178 346 L178 306 Q195 286 212 306 L212 346 Z" fill="#4a2a7a"/>
<line x1="195" y1="292" x2="195" y2="346" stroke="#3a1f66" stroke-width="2"/>
</g>
${Array.from({ length: 10 }, (_, i) => `<path d="M${30 + rnd(i, 21) * 330} ${40 + rnd(i, 22) * 200} l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z" fill="#fff7c2" style="animation:tw ${2 + rnd(i, 23) * 2}s ${rnd(i, 24) * 3}s infinite"/>`).join("")}
<path d="M-10 ${FY - 32} Q195 ${FY - 66} 400 ${FY - 32} L400 520 L-10 520 Z" fill="url(#cg)"/>
<path d="M-10 ${FY - 32} Q195 ${FY - 66} 400 ${FY - 32}" stroke="#c493ff" stroke-width="2" fill="none" opacity=".55"/>
<path d="M178 346 Q170 ${FY - 50} 150 ${FY - 20} L240 ${FY - 20} Q220 ${FY - 50} 212 346 Z" fill="#7d55b8" opacity=".55"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#3a2264"/>
${Array.from({ length: 8 }, (_, i) => {
  const x = 20 + rnd(i, 25) * 350;
  if (Math.abs(x - 195) < 100) return "";
  const y = FY - 18 + rnd(i, 26) * 30;
  return `<circle cx="${x}" cy="${y}" r="3" fill="#ff9ccc"/><circle cx="${x + 5}" cy="${y + 2}" r="2.5" fill="#ffd34d"/>`;
}).join("")}
${platform("#7b4fc0", "#e3b8ff", "#fbe6ff")}`,
);

// ── Ninja: pagoda con luna roja, bambú y pétalos ──────────────────────────────
const PAGODA = page(
  "#120b17",
  `.pt{animation:fall 10s linear infinite}.bb{transform-box:fill-box;transform-origin:bottom center;animation:sway 6s ease-in-out infinite}.ln{animation:flick 2.5s ease-in-out infinite}`,
  `<linearGradient id="ps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f0a18"/><stop offset=".6" stop-color="#2a1430"/><stop offset="1" stop-color="#4a1a2c"/></linearGradient>
<radialGradient id="pm" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#ff7a5c"/><stop offset=".7" stop-color="#e2412f"/><stop offset="1" stop-color="#b92d24"/></radialGradient>
<linearGradient id="pbb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f6a34"/><stop offset=".5" stop-color="#4c9a4f"/><stop offset="1" stop-color="#2a5c2e"/></linearGradient>
<rect width="390" height="520" fill="url(#ps)"/>
${stars(30, "#f6c9c9", 210, 4)}
<circle cx="190" cy="140" r="110" fill="#e2412f" opacity=".18" filter="url(#blur14)"/>
<circle class="c" cx="190" cy="140" r="86" fill="#e2412f" opacity=".12" style="animation:glow 7s ease-in-out infinite"/>
<circle cx="190" cy="140" r="70" fill="url(#pm)"/>
<g stroke="#160d1c" stroke-linecap="round"><line x1="104" y1="126" x2="276" y2="126" stroke-width="6"/><line x1="118" y1="150" x2="262" y2="150" stroke-width="5"/><line x1="140" y1="170" x2="232" y2="170" stroke-width="3"/></g>
<path d="M0 270 L40 230 L80 258 L130 214 L180 262 L230 236 L280 266 L330 226 L390 260 L390 340 L0 340 Z" fill="#1d1226"/>
<!-- pagoda -->
<g fill="#0c0811">
<rect x="56" y="270" width="80" height="80"/>
<path d="M30 276 Q96 252 162 276 L150 266 Q96 242 42 266 Z"/><rect x="66" y="226" width="60" height="44"/>
<path d="M40 232 Q96 210 152 232 L142 222 Q96 200 50 222 Z"/><rect x="76" y="188" width="40" height="38"/>
<path d="M52 194 Q96 174 140 194 L132 184 Q96 166 60 184 Z"/><rect x="92" y="150" width="8" height="36"/>
<polygon points="86,156 96,128 106,156"/>
</g>
${[[70, 286], [122, 286], [80, 240], [112, 240]].map(([x, y], i) => `<rect class="ln" x="${x - 4}" y="${y}" width="8" height="12" rx="3" fill="#ff8a3d" style="animation-delay:${i * 0.5}s"/><circle cx="${x}" cy="${y + 6}" r="9" fill="#ff8a3d" opacity=".35" filter="url(#blur2)"/>`).join("")}
<!-- bambú -->
${[[296, 40, 9], [322, 10, 10], [350, 52, 9], [378, 24, 10]].map(([x, top, w], i) => `<g class="bb" style="animation-delay:-${i * 1.3}s">
<rect x="${x}" y="${top}" width="${w}" height="${FY - top}" rx="3" fill="url(#pbb)"/>
${Array.from({ length: 7 }, (_, k) => `<rect x="${x - 1}" y="${top + 40 + k * 46}" width="${w + 2}" height="3" rx="1.5" fill="#1f4a23"/>`).join("")}
<ellipse cx="${x - 10}" cy="${top + 60}" rx="20" ry="5" fill="#3f8a43" transform="rotate(-28 ${x - 10} ${top + 60})"/>
<ellipse cx="${x + w + 12}" cy="${top + 110}" rx="20" ry="5" fill="#357a3a" transform="rotate(24 ${x + w + 12} ${top + 110})"/>
<ellipse cx="${x - 12}" cy="${top + 170}" rx="18" ry="4.5" fill="#3f8a43" transform="rotate(-20 ${x - 12} ${top + 170})"/></g>`).join("")}
<path d="M-10 ${FY - 30} Q195 ${FY - 60} 400 ${FY - 30} L400 520 L-10 520 Z" fill="#221729"/>
<path d="M-10 ${FY - 30} Q195 ${FY - 60} 400 ${FY - 30}" stroke="#e2412f" stroke-width="1.6" fill="none" opacity=".45"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#120b17"/>
${platform("#2d2036", "#6b4b78", "#ff6a52")}
${Array.from({ length: 14 }, (_, i) => `<path class="pt" d="M${rnd(i, 31) * 420} 0 q4 -4 8 0 q-4 4 -8 0 Z" fill="${i % 3 ? "#f7a1b4" : "#ffd0da"}" style="animation-delay:-${(rnd(i, 32) * 10).toFixed(1)}s;animation-duration:${8 + rnd(i, 33) * 5}s"/>`).join("")}`,
);

// ── Dragón (Oscar): solo el fondo, volcanes de noche (dragon-fondo.png) ───────
const VOLCAN = page(
  "#180d20",
  `.sm{animation:puff 7s ease-out infinite}.em{animation:rise 6s linear infinite}.lv{animation:flick 2.2s ease-in-out infinite}`,
  `<linearGradient id="vs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0820"/><stop offset=".45" stop-color="#26134a"/><stop offset=".72" stop-color="#6a2552"/><stop offset=".88" stop-color="#c2503c"/><stop offset="1" stop-color="#f08a3e"/></linearGradient>
<linearGradient id="vm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#160d22"/><stop offset=".5" stop-color="#2a1834"/><stop offset="1" stop-color="#150b1e"/></linearGradient>
<linearGradient id="vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2230"/><stop offset="1" stop-color="#1c1022"/></linearGradient>
<rect width="390" height="${FY}" fill="url(#vs)"/>
${stars(40, "#e9e2ff", 200, 5)}
<g fill="#3d1d4a"><polygon points="120,300 150,268 180,300"/><polygon points="200,300 232,262 266,300"/><polygon points="330,300 356,276 390,300"/></g>
<!-- volcán izquierdo -->
<g><polygon points="-10,330 46,206 112,206 170,330" fill="url(#vm)"/>
<ellipse cx="79" cy="207" rx="36" ry="8" fill="#ffb347"/><ellipse cx="79" cy="207" rx="22" ry="4.5" fill="#fff0a8"/>
<ellipse cx="79" cy="207" rx="44" ry="16" fill="#ff9a3c" opacity=".35" filter="url(#blur6)"/>
<path class="lv" d="M64 212 C56 236 62 256 46 282 C40 292 36 304 30 316 M96 212 C102 236 96 258 110 284 C116 296 118 306 124 318" stroke="#ff9a3c" stroke-width="3.2" fill="none" stroke-linecap="round"/>
<path d="M64 212 C56 236 62 256 46 282 M96 212 C102 236 96 258 110 284" stroke="#ffd27a" stroke-width="1.2" fill="none" opacity=".8"/></g>
<!-- volcán derecho (entero dentro del cuadro) -->
<g><polygon points="226,330 282,220 318,220 380,330" fill="url(#vm)"/>
<ellipse cx="300" cy="221" rx="28" ry="6.5" fill="#ffb347"/><ellipse cx="300" cy="221" rx="16" ry="3.5" fill="#fff0a8"/>
<ellipse cx="300" cy="221" rx="36" ry="13" fill="#ff9a3c" opacity=".35" filter="url(#blur6)"/>
<path class="lv" d="M290 226 C284 248 290 266 276 290 C270 300 268 310 264 320 M312 226 C318 248 312 268 326 292 C330 302 334 312 338 322" stroke="#ff9a3c" stroke-width="3" fill="none" stroke-linecap="round"/></g>
${[[79, 200, 0], [74, 196, 2.3], [86, 198, 4.6], [300, 214, 1.2], [306, 212, 3.5]].map(([x, y, d]) => `<circle class="sm" cx="${x}" cy="${y}" r="16" fill="#6a5a7a" style="animation-delay:-${d}s"/>`).join("")}
${Array.from({ length: 16 }, (_, i) => {
  const x = i % 2 ? 60 + rnd(i, 41) * 40 : 285 + rnd(i, 42) * 30;
  return `<circle class="em" cx="${x}" cy="${i % 2 ? 210 : 222}" r="${1.4 + rnd(i, 43)}" fill="#ffc46b" style="animation-delay:-${(rnd(i, 44) * 6).toFixed(1)}s;animation-duration:${4 + rnd(i, 45) * 4}s"/>`;
}).join("")}
<ellipse cx="195" cy="${FY - 40}" rx="230" ry="40" fill="#f08a3e" opacity=".22" filter="url(#blur14)"/>
<path d="M-20 ${FY - 30} Q195 ${FY - 72} 410 ${FY - 30} L410 520 L-20 520 Z" fill="url(#vg)"/>
<path d="M-20 ${FY - 30} Q195 ${FY - 72} 410 ${FY - 30}" stroke="#ff8a3a" stroke-width="3" fill="none"/>
<path d="M-20 ${FY - 30} Q195 ${FY - 72} 410 ${FY - 30}" stroke="#ffb35a" stroke-width="8" fill="none" opacity=".25" filter="url(#blur2)"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#180d20"/>
<g class="lv" stroke="#ff9a3c" stroke-width="2.4" fill="none" stroke-linecap="round">
<path d="M20 ${FY + 6} L58 ${FY - 2} L88 ${FY + 10} L118 ${FY + 4}"/><path d="M40 ${FY + 20} L70 ${FY + 14} L100 ${FY + 22}"/>
<path d="M272 ${FY + 4} L302 ${FY + 10} L334 ${FY - 2} L370 ${FY + 6}"/><path d="M290 ${FY + 22} L320 ${FY + 14} L350 ${FY + 20}"/></g>
${platform("#3e2738", "#8a5a62", "#f2b36b")}`,
);

// ── Nuevo: playa al atardecer ─────────────────────────────────────────────────
const PLAYA = page(
  "#e2bd86",
  `.wv{animation:wave 4.5s ease-in-out infinite}.gl{animation:fly 18s linear infinite}.fr{transform-box:fill-box;transform-origin:left center;animation:sway 4s ease-in-out infinite}`,
  `<linearGradient id="ys" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8f6b"/><stop offset=".45" stop-color="#ffb784"/><stop offset=".8" stop-color="#ffd9a3"/><stop offset="1" stop-color="#fff0cc"/></linearGradient>
<linearGradient id="ysea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8fb0"/><stop offset=".5" stop-color="#43a9c4"/><stop offset="1" stop-color="#7dd0d8"/></linearGradient>
<linearGradient id="ysand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dcab"/><stop offset="1" stop-color="#e8c38a"/></linearGradient>
<linearGradient id="ytr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a32"/><stop offset=".5" stop-color="#a8733f"/><stop offset="1" stop-color="#7a4d2a"/></linearGradient>
<rect width="390" height="300" fill="url(#ys)"/>
<circle cx="200" cy="232" r="110" fill="#fff1b0" opacity=".35" filter="url(#blur14)"/>
<g opacity=".25" stroke="#fff6cc" stroke-width="3">${Array.from({ length: 12 }, (_, i) => {
  const a = (Math.PI * (i + 0.5)) / 12;
  return `<line x1="${200 + Math.cos(a + Math.PI) * 60}" y1="${232 + Math.sin(a + Math.PI) * 60}" x2="${200 + Math.cos(a + Math.PI) * 130}" y2="${232 + Math.sin(a + Math.PI) * 130}"/>`;
}).join("")}</g>
<circle cx="200" cy="232" r="52" fill="#ff9e5e"/><circle cx="200" cy="232" r="44" fill="#ffb36e"/>
<g class="cl" style="animation:drift 50s linear infinite">${cloud(40, 70, 0.9, "#fff4ea", "#ffd9c4")}</g>
<g class="cl" style="animation:drift 50s linear infinite;animation-delay:-25s">${cloud(40, 120, 0.6, "#fff4ea", "#ffd9c4")}</g>
<g class="gl" stroke="#5a3a3a" stroke-width="2" fill="none" stroke-linecap="round"><path d="M0 110 q6 -6 12 0 q6 -6 12 0"/><path d="M30 126 q5 -5 10 0 q5 -5 10 0"/></g>
<rect y="244" width="390" height="80" fill="url(#ysea)"/>
<rect x="160" y="246" width="80" height="60" fill="#ffd9a0" opacity=".35" filter="url(#blur6)"/>
${[252, 266, 282, 298].map((y, i) => `<path class="wv" d="M-30 ${y} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#e6fbff" stroke-width="${2.6 - i * 0.4}" fill="none" opacity="${0.8 - i * 0.12}" style="animation-delay:-${i * 1.1}s"/>`).join("")}
<path d="M-10 316 Q100 302 200 312 T400 308 L400 330 L-10 330 Z" fill="#fff5e0" opacity=".9"/>
<path d="M-10 ${FY - 34} Q195 ${FY - 70} 400 ${FY - 34} L400 520 L-10 520 Z" fill="url(#ysand)"/>
<path d="M-10 322 Q195 300 400 322 L400 ${FY - 30} L-10 ${FY - 30} Z" fill="#f2d39e"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#e2bd86"/>
<!-- palmera -->
<g><path d="M48 ${FY - 6} C56 330 60 270 84 198" stroke="url(#ytr)" stroke-width="11" fill="none" stroke-linecap="round"/>
${Array.from({ length: 6 }, (_, k) => `<path d="M${50 + k * 5.5} ${FY - 40 - k * 32} l8 -3" stroke="#6b4426" stroke-width="2"/>`).join("")}
${[[-40, 14], [-10, 4], [25, 8], [60, 18], [140, 6], [175, 20]].map(([a, l], i) => `<path class="fr" d="M84 198 q${Math.cos((a * Math.PI) / 180) * 40} ${Math.sin((a * Math.PI) / 180) * 40 - l} ${Math.cos((a * Math.PI) / 180) * 70} ${Math.sin((a * Math.PI) / 180) * 70 + 18}" stroke="${i % 2 ? "#2f8a4c" : "#3fa35a"}" stroke-width="9" fill="none" stroke-linecap="round" style="animation-delay:-${i * 0.6}s"/>`).join("")}
<circle cx="80" cy="204" r="6" fill="#6b4426"/><circle cx="90" cy="206" r="6" fill="#7a4d2a"/></g>
${[[300, FY - 16], [330, FY + 4], [110, FY + 12]].map(([x, y]) => `<path d="M${x} ${y} a7 7 0 0 1 14 0 Z" fill="#ffb4a2"/><path d="M${x + 3} ${y} l4 -6 M${x + 7} ${y} l0 -7 M${x + 11} ${y} l-4 -6" stroke="#e98a7a" stroke-width="1"/>`).join("")}
<path d="M250 ${FY - 6} l10 -6 l10 6 l-10 6 Z" fill="#ff8f6b"/><circle cx="260" cy="${FY - 6}" r="2" fill="#fff"/>
${platform("#e4c08a", "#fff1d0", "#ffffff")}`,
);

// ── Nuevo: montaña nevada con aurora y nieve ──────────────────────────────────
const NEVADO = page(
  "#d7e4ef",
  `.sn{animation:snow 11s linear infinite}.au{transform-box:fill-box;transform-origin:center;animation:aur 8s ease-in-out infinite}.ch{animation:puff 6s ease-out infinite}`,
  `<linearGradient id="ns" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a7a"/><stop offset=".5" stop-color="#6f9ccc"/><stop offset="1" stop-color="#cfe2f2"/></linearGradient>
<linearGradient id="na" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cf2c6" stop-opacity="0"/><stop offset=".5" stop-color="#7cf2c6" stop-opacity=".7"/><stop offset="1" stop-color="#8ad8ff" stop-opacity="0"/></linearGradient>
<linearGradient id="nsn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3eef8"/></linearGradient>
<rect width="390" height="520" fill="url(#ns)"/>
${stars(24, "#ffffff", 120, 6)}
<g class="au" filter="url(#blur6)"><path d="M-20 70 Q80 30 170 80 T390 60 L390 120 Q290 140 170 120 T-20 130 Z" fill="url(#na)"/></g>
<!-- montañas lejanas -->
<path d="M-20 300 L60 190 L120 250 L190 160 L260 240 L320 180 L410 300 Z" fill="#9db8d6"/>
<path d="M60 190 L80 214 L70 214 L60 204 Z M190 160 L214 194 L200 192 L190 180 L178 196 L170 188 Z M320 180 L340 206 L328 204 Z" fill="#f4f9ff"/>
<!-- montañas cercanas, dos caras -->
<polygon points="-40,330 90,150 220,330" fill="#5f7fa8"/><polygon points="90,150 220,330 120,330" fill="#4a6890"/>
<path d="M90 150 L58 196 L78 190 L92 206 L106 188 L124 198 Z" fill="url(#nsn)"/>
<polygon points="160,330 296,118 432,330" fill="#56769e"/><polygon points="296,118 432,330 330,330" fill="#425f86"/>
<path d="M296 118 L258 174 L282 166 L298 186 L316 162 L338 176 Z" fill="url(#nsn)"/>
<!-- cabaña -->
<g><rect x="300" y="${FY - 78}" width="44" height="30" fill="#8a5a3a"/><polygon points="294,${FY - 78} 322,${FY - 100} 350,${FY - 78}" fill="#f4f9ff"/>
<rect x="314" y="${FY - 68}" width="10" height="10" fill="#ffd97a"/><rect x="314" y="${FY - 68}" width="10" height="10" fill="#ffd97a" filter="url(#blur2)"/>
<rect x="334" y="${FY - 100}" width="7" height="14" fill="#6b4426"/>
${[0, 2, 4].map((d) => `<circle class="ch" cx="337" cy="${FY - 104}" r="6" fill="#ffffff" style="animation-delay:-${d}s"/>`).join("")}</g>
${[18, 52, 84, 232, 266, 376].map((x, i) => pine(x, FY - 34 + (i % 2) * 6, 70 + rnd(i, 51) * 30, i % 2 ? "#2f5e4e" : "#3a6d5b", "#3a2a22", "#ffffff")).join("")}
<path d="M-10 ${FY - 34} Q195 ${FY - 66} 400 ${FY - 34} L400 520 L-10 520 Z" fill="url(#nsn)"/>
<path d="M-10 ${FY - 34} Q195 ${FY - 66} 400 ${FY - 34}" stroke="#ffffff" stroke-width="3" fill="none"/>
<rect y="${FY + 26}" width="390" height="${520 - FY - 26}" fill="#d7e4ef"/>
${platform("#cfdfee", "#ffffff", "#7fa6cc")}
${Array.from({ length: 40 }, (_, i) => `<circle class="sn" cx="${(rnd(i, 61) * 420).toFixed(1)}" cy="0" r="${(1 + rnd(i, 62) * 2.4).toFixed(1)}" fill="#fff" opacity="${(0.6 + rnd(i, 63) * 0.4).toFixed(2)}" style="animation-delay:-${(rnd(i, 64) * 11).toFixed(1)}s;animation-duration:${8 + rnd(i, 65) * 6}s"/>`).join("")}`,
);

export const FONDOS: Fondo[] = [
  { id: "crema", nameKey: "general.fondos.crema", floor: "", dark: false, html: null },
  { id: "bosque", nameKey: "general.fondos.bosque", floor: "#0e3330", dark: true, html: BOSQUE },
  { id: "castillo", nameKey: "general.fondos.castillo", floor: "#3a2264", dark: true, html: CASTILLO },
  { id: "pagoda", nameKey: "general.fondos.pagoda", floor: "#120b17", dark: true, html: PAGODA },
  { id: "volcan", nameKey: "general.fondos.volcan", floor: "#180d20", dark: true, html: VOLCAN },
  { id: "playa", nameKey: "general.fondos.playa", floor: "#e2bd86", dark: false, html: PLAYA },
  { id: "nevado", nameKey: "general.fondos.nevado", floor: "#d7e4ef", dark: false, html: NEVADO },
];

export function fondoById(id: string | null | undefined): Fondo {
  return FONDOS.find((f) => f.id === id) ?? FONDOS[0];
}
