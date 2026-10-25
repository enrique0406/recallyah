import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

// Insignia de racha ENCENDIÉNDOSE (diseño de Oscar: 15-insignia-encendido-v3-
// rapido-de-abajo.html). La llama arranca gris y apagada; una ola de fuego la
// enciende despacio de abajo hacia arriba (~2 s), con destello, chispas, humo y brasas que suben.
// Se dibuja con el mismo SVG + CSS del diseño dentro de un WebView transparente:
// así la animación es idéntica a la que aprobó (sin reinterpretarla).

const FLAME =
  "M55,8 C52,14 52,20 58,26 C64,32 72,36 74,46 C75,54 71,58 69,64 C68,68 69,72 71.5,72.5 C74,73 74,67 75.4,63.4 C81,66 88,74 88,86 C88,100 76,112 58,113.5 C46,115 30,114 22,107 C14,101 11,86 13,74 C14,64 20,52 25.4,44.6 C24,50 27,58 31,58 C36,58 38,52 37,48 C35,40 33,34 34.5,29 C36,22 42,13 55,8 Z";
const MID =
  "M49.6,43.4 C51,50 53,56 58,63 C62,68 63,74 63.4,84 C65,87 69,86 70,80 C71,78 74,78 75,84 C77,95 74,106 66,111 C62,113.5 56,114 52,114 C44,114 33,112 28,105 C23,98 24,84 26,77 C27,73 30,71 33,73 C37,75 41,78 43,74 C45,70 44,60 45,54 C46,50 47,46 49.6,43.4 Z";
const INNER =
  "M50.4,74.6 C45,79 43,86 41,89 C39,91 36,90 35,93 C33,100 36,108 42,112 C46,114 56,114 60,112 C64,109 65,102 62,95 C60,91 57,88 53,84 C51,81 50,78 50.4,74.6 Z";

const CSS = `
html,body{margin:0;height:100%;background:transparent;overflow:hidden}
svg{width:100%;height:100%;display:block;overflow:visible}
.bd .og{fill:#6b6672}.bd .mg{fill:#57535f}.bd .ig{fill:#46424e}
.bd .o{fill:#d63c3c}.bd .m{fill:#ff8a4c}.bd .i{fill:#ffcc5c}
.bd .shadow{fill:rgba(0,0,0,.25);transform-origin:50px 118px;transform:scaleX(.7);opacity:.5}
.bd .fl{transform-origin:50px 114px;transform:scale(.88)}
.bd .mm{transform-origin:50px 114px}
.bd .num{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:800;text-anchor:middle;dominant-baseline:central}
.bd .numg{fill:#a39fab;opacity:.8}
.bd .numc{fill:#fff;stroke:#a82e2e;stroke-width:2.6;paint-order:stroke;stroke-linejoin:round}
.bd .glow{fill:#ff8a4c;opacity:0;transform-origin:50px 70px}
.bd .sk{opacity:0;fill:none;stroke:#a39fab;stroke-width:2.4;stroke-linecap:round}
.bd .e0{fill:#ff6a2a;opacity:.5}
.bd .sp{fill:#ffcc5c;opacity:0}
.bd .rs{fill:#ffcc5c;opacity:0}
.bd .fl{animation:bd-pop .5s cubic-bezier(.2,1.4,.4,1) 2.5s forwards,bd-fk 1.6s ease-in-out 3s infinite}
.bd .mm{animation:bd-mk 1.3s ease-in-out 3s infinite}
.bd .shadow{animation:bd-sh 1.2s ease-out .6s forwards}
.bd .glow{animation:bd-gi 1.8s ease-in .7s forwards,bd-gp 3s ease-in-out 2.6s infinite}
.bd .sk{animation:bd-sm 1s ease-in-out 2 forwards}
.bd .e0{animation:bd-ep .6s ease-in-out 3 alternate,bd-eo .3s 2s forwards}
.bd .sp{animation:bd-bu .7s ease-out 2.5s forwards}
.bd .rs{animation:bd-ri 2.4s ease-in 3s infinite}
@keyframes bd-sh{to{transform:scaleX(1);opacity:1}}
@keyframes bd-gi{to{opacity:.2}}
@keyframes bd-sm{0%{opacity:0;transform:translateY(5px)}30%{opacity:.65}100%{opacity:0;transform:translateY(-14px)}}
@keyframes bd-ri{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-26px);opacity:0}}
@keyframes bd-pop{0%{transform:scale(.88)}50%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes bd-fk{0%,100%{transform:scale(1)}50%{transform:scale(1.03,1.06)}}
@keyframes bd-mk{0%,100%{transform:scale(1)}50%{transform:scale(.97,1.04)}}
@keyframes bd-gp{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes bd-ep{from{opacity:.25}to{opacity:.85}}
@keyframes bd-eo{from{opacity:.5}to{opacity:0}}
@keyframes bd-bu{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(0)}}
`;

// Modo "dead" (racha en riesgo): la MISMA llama detallada, pero se queda gris y apagada;
// solo sube un humo débil y la llama respira despacio. No se enciende nunca.
const DEAD_CSS = `
.bd .live,.bd .glow,.bd .sp,.bd .rs,.bd .e0{display:none}
.bd .fl{animation:bd-dk 3.2s ease-in-out infinite}
.bd .shadow{animation:none;transform:scaleX(1);opacity:1}
.bd .sk{animation:bd-sm 2.6s ease-in-out infinite}
.bd .e0{animation:bd-ep 1.8s ease-in-out infinite alternate;opacity:.35}
.bd .numg{opacity:1}
@keyframes bd-dk{0%,100%{transform:scale(.88)}50%{transform:scale(.9,.87)}}
`;

// Modo "ice" (protector usado): la misma llama detallada; arranca gris y el hielo la cubre
// de abajo hacia arriba (mismo barrido que el fuego, pero azul), con cristales y destellos.
const ICE_CSS = `
.bd .o{fill:#5db4f2}.bd .m{fill:#a6dcff}.bd .i{fill:#eaf8ff}
.bd .numc{stroke:#2a78b8}.bd .glow{fill:#8fd3ff}.bd .sp{fill:#ffffff}.bd .rs{fill:#ffffff}.bd .e0{display:none}
.bd .shard{opacity:0;fill:#d4f0ff;stroke:#ffffff;stroke-width:.8;stroke-linejoin:round;animation:bd-fi .5s ease-out 2.3s forwards}
@keyframes bd-fi{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
`;
const SHARDS = ["M16,108 L24,108 L20,125 Z", "M30,112 L38,112 L34,128 Z", "M44,114 L54,114 L49,131 Z", "M62,112 L70,112 L66,127 Z", "M76,108 L84,108 L80,123 Z"]
  .map((d) => `<path class="shard" d="${d}"/>`)
  .join("");

const SPARKS = [
  [-44, -24, 2.6], [-32, -48, 2], [0, -58, 3], [32, -48, 2], [44, -24, 2.6], [48, 12, 2], [-48, 12, 2], [-16, -40, 1.6],
]
  .map(([x, y, r]) => `<circle class="sp" style="--x:${x}px;--y:${y}px" cx="50" cy="70" r="${r}"/>`)
  .join("");

function html(n: number, mode: "fire" | "dead" | "ice" = "fire"): string {
  // Los hitos de 3 cifras (100) llevan el número más chico para que quepa en la llama.
  const fs = n >= 100 ? 17 : 24;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}${mode === "dead" ? DEAD_CSS : mode === "ice" ? ICE_CSS : ""}</style></head><body>
<svg class="bd" viewBox="-34 -44 168 196" preserveAspectRatio="xMidYMid meet">
<defs><clipPath id="wipe"><path transform="translate(0 122)" d="M-10,0 Q5,-6 20,0 T50,0 T80,0 T110,0 V160 H-10 Z"><animateTransform attributeName="transform" type="translate" from="0 122" to="0 -8" begin="0.6s" dur="2s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".35 0 .3 1"/></path></clipPath></defs>
<ellipse class="shadow" cx="50" cy="118" rx="32" ry="2.6"/><circle class="glow" cx="50" cy="70" r="52"/>
<path class="sk" style="animation-delay:0s" d="M50,6 q-5,-6 0,-12 t0,-12"/>
<path class="sk" style="animation-delay:0.2s" d="M60,14 q5,-6 0,-12 t0,-12"/>
<path class="sk" style="animation-delay:0.4s" d="M40,16 q-5,-6 0,-12 t0,-12"/>
<g class="fl">
<path class="og" d="${FLAME}"/><path class="mg" d="${MID}"/><path class="ig" d="${INNER}"/>
<text class="num numg" x="50" y="93" font-size="${fs}">${n}</text>
<g class="live" clip-path="url(#wipe)"><path class="o" d="${FLAME}"/><g class="mm"><path class="m" d="${MID}"/><path class="i" d="${INNER}"/></g><text class="num numc" x="50" y="93" font-size="${fs}">${n}</text></g>
</g>
<circle class="e0" cx="50" cy="104" r="4"/>
${mode === "ice" ? SHARDS : ""}
${SPARKS}
<circle class="rs" style="animation-delay:3s" cx="20" cy="70" r="2"/>
<circle class="rs" style="animation-delay:4.2s" cx="82" cy="62" r="1.7"/>
<circle class="rs" style="animation-delay:5.2s" cx="36" cy="30" r="1.5"/>
</svg></body></html>`;
}

export function StreakFlameBadge({ n, width = 300, mode = "fire" }: { n: number; width?: number; mode?: "fire" | "dead" | "ice" }) {
  const source = useMemo(() => ({ html: html(n, mode) }), [n, mode]);
  return (
    <View style={{ width, height: Math.round(width * (196 / 168)) }} pointerEvents="none">
      <WebView
        source={source}
        style={styles.web}
        originWhitelist={["*"]}
        scrollEnabled={false}
        javaScriptEnabled={false}
        androidLayerType="hardware"
        backgroundColor="transparent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: "transparent" },
});
