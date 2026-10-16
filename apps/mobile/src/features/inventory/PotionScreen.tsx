import { useEffect, useRef } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { brandFonts } from "../../theme/fonts";
import { playFx } from "../../lib/sound";

// Poción de XP activada (spec 8.4 + Parte 7 fila 3): pantalla completa. El
// líquido rojo SUBE de abajo hacia arriba desde el beige (`09-fondo-liquido-sube`
// de Oscar) y al llenar aparece la poción de frente meciéndose con destellos
// (`07-pocion-de-frente`). El líquido va SIN sonido (Oscar); suenan la poción y
// los destellos. No es un <Modal> de RN, igual que el cofre.

const usePotionScreen = create<{ mult: number | null }>(() => ({ mult: null }));

/** Muestra la pantalla de la poción recién activada. */
export function showPotion(mult: number): void {
  usePotionScreen.setState({ mult });
}

const FILL_MS = 2600; // lo que tarda el líquido en cubrir la pantalla
const POTION_AT = 2300; // aparece la poción (justo antes de terminar de llenar)

const LIQUID = `<g class="liq">
<g class="w2"><path fill="#F55B88" d="M-180,-16 q45,26 90,0 t90,0 t90,0 t90,0 t90,0 t90,0 t90,0 t90,0 V900 H-180 Z"/></g>
<g class="w1"><path fill="#E8245F" d="M-180,0 q45,26 90,0 t90,0 t90,0 t90,0 t90,0 t90,0 t90,0 t90,0 V900 H-180 Z"/></g>
<circle cx="60" cy="-48" r="5" fill="#E8245F"/><circle cx="130" cy="-82" r="3" fill="#E8245F"/><circle cx="210" cy="-60" r="7" fill="#E8245F"/><circle cx="290" cy="-96" r="4" fill="#E8245F"/><circle cx="332" cy="-44" r="3" fill="#E8245F"/><circle cx="170" cy="-118" r="3" fill="#E8245F"/>
<path d="M92,56 q16,-12 34,-8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".85"/><path d="M240,48 q14,-10 30,-6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>
<g fill="#F2487A">${[
  [50, 120, 10, 0], [300, 200, 14, 0.5], [160, 300, 8, 1], [70, 380, 16, 0.3], [270, 450, 9, 0.8], [200, 520, 12, 1.3],
  [320, 590, 7, 0.2], [110, 640, 11, 0.9], [40, 250, 6, 1.1], [240, 130, 6, 0.6], [150, 90, 5, 0.1], [330, 340, 5, 1.4],
]
  .map(([x, y, r, d]) => `<circle class="fb" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="${r}"/>`)
  .join("")}</g>
<g fill="none" stroke="#F2487A" stroke-width="2">${[
  [120, 180, 9, 0], [230, 260, 12, 0.7], [60, 460, 8, 1.2], [290, 540, 10, 0.4], [180, 420, 7, 1], [90, 560, 6, 0.2],
]
  .map(([x, y, r, d]) => `<circle class="fb" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="${r}"/>`)
  .join("")}</g>
</g>`;

const SPARK = (x: number, y: number, s: number, d: number) =>
  `<g transform="translate(${x},${y}) scale(${s})"><path class="st" fill="#FFC93C" style="animation-delay:${d}s" d="M0,-14 q3,11 14,14 q-11,3 -14,14 q-3,-11 -14,-14 q11,-3 14,-14z"/></g>`;

const BOTTLE = `<svg class="pf" viewBox="-130 -190 260 290">
<defs><clipPath id="lq3"><path d="M-20,-128 L-20,-73.3 A76,76 0 1 0 20,-73.3 L20,-128 Z"/></clipPath></defs>
${SPARK(-104, -70, 1, 0)}${SPARK(-80, -122, 0.65, 0.8)}${SPARK(-116, -104, 0.43, 1.5)}${SPARK(110, 40, 1, 0.4)}${SPARK(104, 2, 0.65, 1.1)}${SPARK(92, 84, 0.43, 1.8)}
<path fill="#8DABAE" d="M-20,-128 L-20,-73.3 A76,76 0 1 0 20,-73.3 L20,-128 Z"/>
<g clip-path="url(#lq3)"><g class="wv">
<path fill="#E8245F" d="M-120,-16 C-80,-38 -30,-10 10,-22 C50,-34 80,-28 120,-10 V130 H-120 Z"/>
<path fill="#CC1050" d="M-120,8 C-80,-6 -30,16 20,4 C60,-6 90,0 120,8 V130 H-120 Z"/>
</g>
<ellipse cx="6" cy="62" rx="30" ry="9" fill="#AB1744"/>
<g class="ib"><circle cx="-22" cy="30" r="11" fill="#E8245F"/><circle cx="-48" cy="14" r="5" fill="#E8245F"/><circle cx="34" cy="44" r="6" fill="none" stroke="#E8245F" stroke-width="2"/><circle cx="-30" cy="52" r="5" fill="none" stroke="#E8245F" stroke-width="2"/><circle cx="52" cy="22" r="9" fill="none" stroke="#E8245F" stroke-width="2"/><circle cx="-4" cy="44" r="4" fill="#E8245F"/></g></g>
<path fill="none" stroke="#C9DBCB" stroke-width="16" stroke-linejoin="round" d="M-20,-128 L-20,-73.3 A76,76 0 1 0 20,-73.3 L20,-128 Z"/>
<rect x="-34" y="-150" width="68" height="22" rx="11" fill="#C9DBCB"/>
<rect x="-18" y="79" width="36" height="6" rx="3" fill="#8DABAE"/>
<rect x="-84" y="-14" width="6" height="30" rx="3" fill="#8DABAE"/>
<rect x="76" y="-40" width="6" height="22" rx="3" fill="#8DABAE"/>
<rect x="-18" y="-146" width="36" height="34" rx="6" fill="#E06C42"/>
<rect x="-18" y="-146" width="13" height="34" rx="6" fill="#C25B38"/>
<rect x="-27" y="-176" width="54" height="34" rx="9" fill="#BC5B37"/>
<rect x="12" y="-176" width="15" height="34" rx="9" fill="#A44A2D"/>
<rect x="-14" y="-108" width="7" height="24" rx="3.5" fill="#F1F4F2"/>
<path d="M-62,16 A62,62 0 0 1 -20,-58" fill="none" stroke="#F1F4F2" stroke-width="12" stroke-linecap="round"/>
<rect x="-58" y="44" width="9" height="20" rx="4.5" fill="#F1F4F2" transform="rotate(-25 -53 54)"/>
</svg>`;

// `potionTop`: % del alto donde va el centro de la poción (deja lugar al título).
const html = (potionTop: number) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
html,body{margin:0;height:100%;overflow:hidden;background:#FBF1DE}
body:not(.go) *{animation-play-state:paused!important}
.liq,.pf,.w1,.w2{will-change:transform}
.bg{position:fixed;inset:0;width:100%;height:100%}
.liq{transform:translateY(900px);animation:fill ${FILL_MS}ms cubic-bezier(.5,.05,.3,1) forwards}
.w1{animation:w 1.7s linear infinite}.w2{animation:w 2.4s linear infinite reverse}
.fb{animation:fl 2.6s ease-in-out infinite alternate}
@keyframes fill{from{transform:translateY(900px)}to{transform:translateY(-80px)}}
@keyframes w{from{transform:translateX(0)}to{transform:translateX(-180px)}}
@keyframes fl{from{transform:translateY(0)}to{transform:translateY(-8px)}}
.pfw{position:fixed;left:0;right:0;top:${potionTop}%;display:flex;justify-content:center;transform:translateY(-50%)}
.pf{display:block;width:66vw;max-width:300px;height:auto;aspect-ratio:260/290;transform:scale(.6);opacity:0;animation:pop .5s cubic-bezier(.3,1.5,.5,1) ${POTION_AT}ms forwards}
@keyframes pop{to{opacity:1;transform:scale(1)}}
.pf .wv{animation:sway 3.2s ease-in-out infinite alternate}
.pf .ib{animation:ib 3s ease-in-out infinite alternate}
.pf .st{transform-box:fill-box;transform-origin:center;animation:tw 2.4s ease-in-out infinite}
@keyframes sway{from{transform:translateX(-12px)}to{transform:translateX(12px)}}
@keyframes ib{from{transform:translateY(0)}to{transform:translateY(-6px)}}
@keyframes tw{0%,100%{transform:scale(.5);opacity:.4}50%{transform:scale(1);opacity:1}}
</style></head><body>
<svg class="bg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMax slice">${LIQUID}</svg>
<div class="pfw">${BOTTLE}</div>
<script>addEventListener("load",function(){requestAnimationFrame(function(){requestAnimationFrame(function(){document.body.className="go";window.ReactNativeWebView&&window.ReactNativeWebView.postMessage("go")})})})</script>
</body></html>`;

export function PotionScreen() {
  const mult = usePotionScreen((s) => s.mult);
  if (mult == null) return null;
  return <PotionView mult={mult} />;
}

function PotionView({ mult }: { mult: number }) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const m = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(mult);

  // Los sonidos arrancan cuando el WebView empieza la animación (no al montar),
  // si no se adelantan a la imagen.
  const arrancar = () => {
    if (timers.current.length) return;
    timers.current.push(setTimeout(() => playFx("pocion-aparece"), POTION_AT));
    timers.current.push(setTimeout(() => playFx("pocion-destellos"), POTION_AT + 600));
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    const all = timers.current;
    return () => {
      all.forEach(clearTimeout);
      sub.remove();
    };
  }, []);

  const cerrar = () => {
    playFx("modal-cierra");
    usePotionScreen.setState({ mult: null });
  };

  return (
    <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(180)}>
      <WebView
        source={{ html: html(46) }}
        style={{ flex: 1, backgroundColor: "#FBF1DE" }}
        scrollEnabled={false}
        originWhitelist={["*"]}
        javaScriptEnabled
        onMessage={arrancar}
        androidLayerType="hardware"
      />
      <View style={[styles.layer, { paddingTop: insets.top + height * 0.08, paddingBottom: insets.bottom + 28 }]} pointerEvents="box-none">
        <Animated.View entering={FadeInDown.duration(320).delay(FILL_MS - 200)} style={styles.head}>
          <Text style={styles.title} adjustsFontSizeToFit numberOfLines={2}>
            {t("inventario.usadaTitulo")}
          </Text>
          <Text style={styles.sub}>{t("inventario.pocionSub")}</Text>
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Animated.View entering={FadeIn.duration(300).delay(FILL_MS + 300)} style={styles.foot}>
          <View style={styles.pill}>
            <Text style={styles.pillTxt}>{t("inventario.pocionPill", { m })}</Text>
          </View>
          <Pressable
            onPress={cerrar}
            style={({ pressed }) => [styles.btn, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 3 }]}
            accessibilityRole="button"
          >
            <Text style={styles.btnTxt}>{t("inventario.genial")}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: "center", paddingHorizontal: 24 },
  head: { alignItems: "center", gap: 6 },
  title: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 30, textAlign: "center" },
  sub: { color: "#fff", fontFamily: brandFonts.body600, fontSize: 15, textAlign: "center", opacity: 0.95 },
  foot: { width: "100%", maxWidth: 420, alignItems: "center", gap: 22 },
  pill: { backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 },
  pillTxt: { color: "#fff", fontFamily: brandFonts.h800, fontSize: 17 },
  btn: {
    width: "100%",
    alignItems: "center",
    backgroundColor: "#FFD166",
    borderRadius: 999,
    paddingVertical: 16,
    borderBottomWidth: 5,
    borderBottomColor: "#E0A92E",
  },
  btnTxt: { color: "#2B1D2E", fontFamily: brandFonts.h800, fontSize: 18 },
});
