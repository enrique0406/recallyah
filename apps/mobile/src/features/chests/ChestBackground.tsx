import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import type { ChestKind } from "./api";

// Fondos del cofre de Oscar (`11-fondos-cofre-basico-epico.html`): básico azul
// con burbujas que suben; épico morado con rayos que giran, destellos dorados y
// borde dorado. Mismo SVG, a pantalla completa (slice = cubre sin deformar).
const CSS = `html,body{margin:0;height:100%;overflow:hidden;background:BG}
svg{width:100%;height:100%;display:block}
.bb{animation:rise 8s ease-in infinite;opacity:0}
.sp{transform-box:fill-box;transform-origin:center;animation:tw 2.6s ease-in-out infinite}
.rays{transform-origin:180px 320px;animation:spin 40s linear infinite}
@keyframes rise{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-110px);opacity:0}}
@keyframes tw{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1);opacity:1}}
@keyframes spin{to{transform:rotate(360deg)}}`;

const BUBBLES = [
  [0, 60, 560, 12], [1.4, 300, 520, 18], [3, 120, 430, 8], [4.2, 260, 340, 10],
  [2.2, 40, 300, 14], [5.5, 320, 200, 9], [6.4, 150, 150, 16], [3.6, 220, 610, 9],
]
  .map(([d, x, y, r]) => `<circle class="bb" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="${r}" fill="rgba(255,255,255,.22)"/>`)
  .join("");

const BASICO = `<rect x="-400" y="-400" width="1160" height="1440" fill="#3B8FE0"/>
<circle cx="180" cy="320" r="170" fill="#fff" opacity=".07"/><circle cx="180" cy="320" r="110" fill="#fff" opacity=".08"/>${BUBBLES}`;

const STAR = "M0,-14 q3,11 14,14 q-11,3 -14,14 q-3,-11 -14,-14 q11,-3 14,-14z";
const STARS = [
  [60, 120, 1.1, 0], [300, 180, 1, 0.8], [80, 520, 0.9, 1.5], [290, 500, 1.2, 0.4],
  [180, 70, 0.7, 1.1], [322, 370, 0.6, 1.9], [40, 330, 0.6, 2.2],
]
  .map(([x, y, s, d]) => `<g transform="translate(${x},${y}) scale(${s})"><path class="sp" style="animation-delay:${d}s" d="${STAR}"/></g>`)
  .join("");
const DOTS = [[0.3, 120, 230, 2.5], [1.3, 250, 110, 2.5], [2, 230, 580, 2.5], [0.9, 140, 600, 2], [1.7, 330, 290, 2]]
  .map(([d, x, y, r]) => `<circle class="sp" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="${r}"/>`)
  .join("");
const RAYS = Array.from({ length: 12 }, (_, i) => `<use href="#ray" transform="rotate(${i * 30} 180 320)"/>`).join("");

const EPICO = `<defs><polygon id="ray" points="180,320 75,-480 285,-480"/></defs>
<rect x="-400" y="-400" width="1160" height="1440" fill="#5B2BA8"/>
<circle cx="180" cy="320" r="230" fill="#C9A0FF" opacity=".10"/>
<g class="rays" fill="#D9B8FF" opacity=".14">${RAYS}</g>
<circle cx="180" cy="320" r="150" fill="#C9A0FF" opacity=".12"/><circle cx="180" cy="320" r="95" fill="#E3CCFF" opacity=".16"/>
<g fill="#FFD166">${STARS}</g><g fill="#fff">${DOTS}</g>`;

function html(kind: ChestKind): string {
  const bg = kind === "morado" ? "#5B2BA8" : "#3B8FE0";
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS.replace("BG", bg)}</style></head><body><svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">${kind === "morado" ? EPICO : BASICO}</svg></body></html>`;
}

const HTML = { comun: html("comun"), morado: html("morado") };
export const CHEST_BG = { comun: "#3B8FE0", morado: "#5B2BA8" } as const;

export function ChestBackground({ kind }: { kind: ChestKind }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: CHEST_BG[kind] }]} pointerEvents="none">
      <WebView
        key={kind}
        source={{ html: HTML[kind] }}
        style={{ flex: 1, backgroundColor: CHEST_BG[kind] }}
        scrollEnabled={false}
        originWhitelist={["*"]}
        javaScriptEnabled={false}
        androidLayerType="hardware"
      />
      {/* Borde dorado del épico: en RN, así queda pegado a la pantalla real. */}
      {kind === "morado" ? <View style={styles.goldEdge} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  goldEdge: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    margin: 8,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: "rgba(255,209,102,0.75)",
  },
});
