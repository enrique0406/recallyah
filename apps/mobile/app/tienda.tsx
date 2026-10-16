import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Defs, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@recallyah/api-client";
import { ArrowLeft, Check, Play, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import { useVw } from "../src/theme/scale";
import {
  PAID_COLORS,
  STORE_CATALOG,
  type StoreCatalogItem,
} from "../src/theme/theme";
import { TagTexture } from "../src/theme/TagTexture";
import { EventPreview } from "../src/features/skins/EventPreview";
import { TAB_BAR_CLEARANCE } from "../src/shell/AppTabBar";
import { useAuth } from "../src/auth/AuthContext";
import { showPro } from "../src/features/config/pro";
import { AD_REWARD_GECKCOIN, AD_REWARD_SE_ACREDITA, useRewardedAds } from "../src/features/ads";
import { previewCredit, useCoins } from "../src/features/coins/useCoins";
import { claimAdReward, COINS_KEY } from "../src/features/coins/api";
import { formatCoinsFull } from "../src/features/coins/formatCoins";
import { useStoreCatalog } from "../src/features/store/useStoreCatalog";
import { useDivisas } from "../src/features/divisas/useDivisas";
import { useGcoinPurchase } from "../src/features/divisas/useGcoinPurchase";
import { GeckoOffer } from "../src/features/geckos/GeckoOffer";
import { Potenciadores, type RenderBuy } from "../src/features/inventory/Potenciadores";
import { CofresEnVenta, FondosEnVenta } from "../src/features/inventory/FondosYCofres";
import type { ConversionPack, IapGcoinPack } from "../src/features/divisas/api";
import {
  dialogConfirm,
  dialogError,
  dialogExito,
  dialogPremio,
} from "../src/shell/dialog";
import i18n from "../src/i18n/config";

const GECKCOIN = require("../assets/coins/geckcoin.png");
const GCOIN = require("../assets/coins/gcoin.png");

// Confirmación previa a TODA compra del catálogo. Gastar monedas es
// irreversible (no hay devolución), y la tarjeta entera es el área tocable: sin
// esto, un toque de más vacía el saldo.
function confirmarCompra(item: StoreCatalogItem): Promise<boolean> {
  const moneda = item.currency === "geckcoin" ? "geckcoin" : "gcoin";
  // Nombre del item: puede ser una CLAVE de traducción (catálogo estático,
  // ver STORE_CATALOG) o texto literal ya resuelto (catálogo del servidor).
  const nombre = i18n.exists(item.name) ? i18n.t(item.name) : item.name;
  return dialogConfirm({
    title: i18n.t("store.confirmarCompraTitulo", { name: nombre }),
    message: i18n.t("store.confirmarCompraMensaje", { price: item.price, moneda }),
    confirmText: i18n.t("store.comprar"),
  });
}

// Contenedores de monedas por tier (oro = gcoin, plata = geckcoin).
const GCOIN_TIER = {
  monton: require("../assets/divisa/gcoin-oro-monton.png"),
  bolsa: require("../assets/divisa/gcoin-oro-bolsa.png"),
  cofre: require("../assets/divisa/gcoin-oro-cofre.png"),
} as const;
const GECKCOIN_TIER = {
  monton: require("../assets/divisa/geckcoin-plata-monton.png"),
  bolsa: require("../assets/divisa/geckcoin-plata-bolsa.png"),
  cofre: require("../assets/divisa/geckcoin-plata-cofre.png"),
} as const;

// Paleta de madera del MUEBLE (espejo de la web: index.css `.store-mueble`). Los
// degradados se pintan con react-native-svg (no hay expo-linear-gradient), igual
// que Skeleton.tsx. Mundo de madera fijo, no sigue el tema claro/oscuro.
const WOOD = {
  screen: "#221b13",
  frame: ["#6b5642", "#493829"] as const,
  pane: ["#61492f", "#503c28"] as const,
  sign: ["#7c6549", "#59452f"] as const,
  border: "#3a2e20",
  cream: "#ead9be",
  buyBrown: ["#8a6b49", "#5e472f"] as const,
  buyGold: ["#f0d48a", "#8a6621"] as const,
  goldBorder: "#6b4e17",
  goldInk: "#4a340f",
  buyInk: "#f1e2c4",
  card: "#1b1e24",
  ink: "#e6e8eb",
  inkSoft: "#aeb4bb",
  screw: "#c9b48f",
  dot: "rgba(255,255,255,0.28)",
  dotOn: "#e7c98c",
  lip: "#241a10",
  edge: "rgba(255,255,255,0.22)",
};

// Sombras (formato RN: shadow* iOS + elevation Android), más marcadas que las
// del theme para dar profundidad de mueble. El bisel "inset" del web se finge
// con labio inferior oscuro (borderBottom) + filo superior claro (borderTop).
const SHADOW = {
  mueble: { shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 14 },
  raised: { shadowColor: "#000", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.45, shadowRadius: 9, elevation: 7 },
  card: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 7, elevation: 5 },
};

// Relleno de madera: degradado vertical que llena el contenedor. Va de PRIMERO
// (debajo del contenido). El contenedor debe tener overflow:'hidden' para que
// respete su borderRadius.
function WoodFill({
  colors,
  grain,
  w,
  h,
}: {
  colors: readonly [string, string];
  /** Dibuja la veta (juntas de tablón + vetas verticales). Necesita w/h reales
   *  para que el <Pattern> tape todo (RN-svg con "100%" a veces sólo tapa parte). */
  grain?: boolean;
  w?: number;
  h?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradId = "wf" + uid;
  const grainId = "wg" + uid;
  const dw = w && w > 0 ? w : "100%";
  const dh = h && h > 0 ? h : "100%";
  return (
    <Svg style={StyleSheet.absoluteFill} width={dw} height={dh} pointerEvents="none">
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="1" stopColor={colors[1]} />
        </LinearGradient>
        {grain ? (
          <Pattern id={grainId} width={120} height={30} patternUnits="userSpaceOnUse">
            {/* Junta de tablón: línea oscura + filo claro debajo. */}
            <Rect x={0} y={0} width={120} height={1.8} fill="rgba(0,0,0,0.18)" />
            <Rect x={0} y={1.8} width={120} height={1} fill="rgba(255,255,255,0.05)" />
            {/* Vetas verticales de distinto grosor/opacidad (se lee como madera). */}
            <Rect x={14} y={0} width={1} height={30} fill="rgba(0,0,0,0.06)" />
            <Rect x={31} y={0} width={1.5} height={30} fill="rgba(0,0,0,0.045)" />
            <Rect x={52} y={0} width={1} height={30} fill="rgba(255,255,255,0.035)" />
            <Rect x={70} y={0} width={1} height={30} fill="rgba(0,0,0,0.05)" />
            <Rect x={92} y={0} width={1.5} height={30} fill="rgba(0,0,0,0.035)" />
            <Rect x={106} y={0} width={1} height={30} fill="rgba(255,255,255,0.03)" />
            {/* Veta curva del grano. */}
            <Path d="M0,15 Q30,11 60,16 T120,15" stroke="rgba(0,0,0,0.05)" strokeWidth={1} fill="none" />
          </Pattern>
        ) : null}
      </Defs>
      <Rect x="0" y="0" width={dw} height={dh} fill={`url(#${gradId})`} />
      {grain ? <Rect x="0" y="0" width={dw} height={dh} fill={`url(#${grainId})`} /> : null}
    </Svg>
  );
}

// Tornillo de esquina del marco: cabeza metálica con cruz Phillips + brillo.
function CornerScrew({ styles, pos }: { styles: Styles; pos: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.frameScrew, pos]}>
      <View style={styles.screwCrossH} />
      <View style={styles.screwCrossV} />
      <View style={styles.screwHi} />
    </View>
  );
}

// Destello que BARRE la moneda: una franja de luz diagonal que cruza el metal de
// una esquina a la otra cada tanto (shine metálico). Recortada al círculo de la
// moneda con overflow. Native driver.
function CoinShine({ size }: { size: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  const id = "shine" + useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(1800),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const barW = size * 0.5;
  const barH = size * 1.9;
  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-size * 0.7, size * 1.2],
  });
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", width: size, height: size, borderRadius: 999, overflow: "hidden" }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: (size - barH) / 2,
          left: 0,
          width: barW,
          height: barH,
          transform: [{ translateX }, { rotate: "22deg" }],
        }}
      >
        <Svg width={barW} height={barH}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={barW} height={barH} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// Resplandor radial detrás de la imagen de un pack (oro para gcoin, plata para
// geckcoin): hace que el montón "brille" y se sienta valioso. Radial = sin borde.
function ShopGlow({ color }: { color: string }) {
  const id = "sg" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg width={78} height={78} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.55} />
          <Stop offset="0.55" stopColor={color} stopOpacity={0.16} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={78} height={78} fill={`url(#${id})`} />
    </Svg>
  );
}

// Letrero de sección: tabla de madera con un tornillo en cada punta.
function SectionSign({ label, styles }: { label: string; styles: Styles }) {
  return (
    <View style={styles.sect}>
      <WoodFill colors={WOOD.sign} />
      <View style={[styles.screw, styles.screwL]} />
      <Text style={styles.sectText}>{label}</Text>
      <View style={[styles.screw, styles.screwR]} />
    </View>
  );
}

// Botón "Conseguir" de madera: marrón por defecto, DORADO para items en gcoin
// (la moneda de Pro). Muestra la imagen de la moneda.
function BuyButton({
  label,
  coinImg,
  gold,
  busy,
  disabled,
  onPress,
  t,
  styles,
}: {
  label: string;
  coinImg?: number;
  gold?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  t: Theme;
  styles: Styles;
}) {
  return (
    <Pressable
      style={[styles.buy, gold ? styles.buyGold : styles.buyBrown, disabled && styles.buyOff]}
      onPress={onPress}
      disabled={disabled}
    >
      <WoodFill colors={gold ? WOOD.buyGold : WOOD.buyBrown} />
      {busy ? (
        <ActivityIndicator color={gold ? WOOD.goldInk : WOOD.buyInk} />
      ) : (
        <View style={styles.buyInner}>
          <Text style={[styles.buyText, gold && styles.buyTextGold]}>{label}</Text>
          {coinImg ? <Image source={coinImg} style={styles.buyCoin} resizeMode="contain" /> : null}
        </View>
      )}
    </Pressable>
  );
}

// Tarjeta de anuncio premiado: mirar un anuncio → geckcoins gratis (estilo Clash
// Royale). Acento verde de "gratis". Muestra un rewarded de AdMob al tocarla.
function AdCard({
  reward,
  onPress,
  ocupado,
  t,
  styles,
}: {
  reward: number;
  onPress: () => void;
  /** El anuncio se está cargando o ya está en pantalla: no aceptar otro toque. */
  ocupado?: boolean;
  t: Theme;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  return (
    <Pressable
      style={[styles.adCard, ocupado && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={ocupado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!ocupado, busy: !!ocupado }}
    >
      <View style={styles.adIcon}>
        {ocupado ? (
          <ActivityIndicator size="small" color="#0c1a12" />
        ) : (
          <Play size={20} color="#0c1a12" />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.adTitle}>{tr("store.adCard.titulo")}</Text>
        <Text style={styles.adSub}>{tr("store.adCard.subtitulo")}</Text>
      </View>
      <View style={styles.adReward}>
        <Text style={styles.adFree}>{tr("store.adCard.gratis")}</Text>
        <View style={styles.adRewardRow}>
          <Image source={GECKCOIN} style={styles.adCoin} resizeMode="contain" />
          <Text style={styles.adPlus}>+{reward}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// Tarjeta de un pack de recarga de gcoin (IAP consumible). La compra pasa por
// RevenueCat (ver `useGcoinPurchase`). El PRECIO visible sale de RevenueCat
// (`product.priceString`: moneda e impuestos del usuario), nunca del `priceHint`
// del catálogo del backend (ese es solo referencia interna).
function IapPackCard({
  pack,
  precio,
  onPress,
  busy,
  styles,
}: {
  pack: IapGcoinPack;
  /** Precio localizado de RevenueCat, o `null` si todavía no resolvió. */
  precio: string | null;
  onPress: () => void;
  /** Compra en curso: no aceptar otro toque. */
  busy?: boolean;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  return (
    <View style={[styles.bundle, pack.popular ? styles.bundleBest : null]}>
      {pack.popular ? (
        <View style={styles.popBadge}>
          <Text style={styles.popBadgeText}>{tr("store.masPopular")}</Text>
        </View>
      ) : null}
      <View style={styles.shopImgWrap}>
        <ShopGlow color="#ffd86b" />
        <Image source={GCOIN_TIER[pack.tier]} style={styles.shopImg} resizeMode="contain" />
      </View>
      <View style={styles.shopAmountRow}>
        <Text style={styles.bundleAmount}>{pack.gcoin}</Text>
        <Image source={GCOIN} style={styles.shopAmountCoin} resizeMode="contain" />
      </View>
      {pack.bonusPct ? <Text style={styles.bundleBonus}>+{pack.bonusPct}%</Text> : null}
      <Pressable
        style={({ pressed }) => [
          styles.bundleBuy,
          pressed && styles.bundleBuyPressed,
          busy && { opacity: 0.6 },
        ]}
        onPress={onPress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!busy, busy: !!busy }}
      >
        {busy ? (
          <ActivityIndicator color="#08160d" />
        ) : (
          <Text style={styles.bundleBuyText}>{precio ?? "—"}</Text>
        )}
      </Pressable>
    </View>
  );
}

// Fila de cambio gcoin → geckcoin. Esto SÍ funciona (llama al backend): muestra lo
// que recibís y lo que pagás, y cambia al tocar (idempotente por clave de cliente).
function ConvertCard({
  pack,
  saldoGcoin,
  bloqueado,
  onConvert,
  styles,
}: {
  pack: ConversionPack;
  saldoGcoin: number;
  bloqueado: boolean;
  onConvert: () => Promise<unknown>;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  const [busy, setBusy] = useState(false);
  const alcanza = saldoGcoin >= pack.gcoinCost;

  const doConvert = async () => {
    if (busy || bloqueado || !alcanza) return;
    setBusy(true);
    try {
      await onConvert();
      void dialogExito(
        tr("store.listoTitulo"),
        tr("store.convertCard.cambiado", { gcoin: pack.gcoinCost, geckcoin: pack.geckcoinOut }),
      );
    } catch (e) {
      void dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("store.convertCard.errorCambio"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.bundle}>
      <View style={styles.shopImgWrap}>
        <ShopGlow color="#eaf0f6" />
        <Image source={GECKCOIN_TIER[pack.tier]} style={styles.shopImg} resizeMode="contain" />
      </View>
      <View style={styles.shopAmountRow}>
        <Text style={styles.bundleAmount}>{pack.geckcoinOut}</Text>
        <Image source={GECKCOIN} style={styles.shopAmountCoin} resizeMode="contain" />
      </View>
      <View style={styles.convCostRow}>
        <Image source={GCOIN} style={styles.convCostCoin} resizeMode="contain" />
        <Text style={styles.convCost}>{pack.gcoinCost}</Text>
      </View>
      <Pressable
        style={({ pressed }) => [
          styles.bundleBuy,
          styles.convBuy,
          pressed && styles.bundleBuyPressed,
          !alcanza && styles.convBtnOff,
        ]}
        onPress={doConvert}
        disabled={busy || bloqueado || !alcanza}
      >
        {busy ? (
          <ActivityIndicator color="#4a340f" />
        ) : (
          <Text style={[styles.bundleBuyText, styles.convBuyText]}>
            {alcanza ? tr("store.convertCard.cambiar") : tr("store.convertCard.sinGcoin")}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

// Borde de COLORES (degradado) para destacar el banner de Pro. En RN no hay
// gradient-border nativo: se pinta un degradado que llena el contenedor y una
// tarjeta interior con margen lo tapa, dejando el degradado como anillo.
function GradientBorder({
  radius,
  width,
  children,
}: {
  radius: number;
  width: number;
  children: ReactNode;
}) {
  const id = "gb" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View style={{ borderRadius: radius, overflow: "hidden", ...SHADOW.card }}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FF6CAB" />
            <Stop offset="0.35" stopColor="#8A7CFF" />
            <Stop offset="0.7" stopColor="#22D3C5" />
            <Stop offset="1" stopColor="#FFD46B" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <View style={{ margin: width, borderRadius: Math.max(0, radius - width), overflow: "hidden" }}>
        {children}
      </View>
    </View>
  );
}

// Banner de Pro: va PRIMERO en la tienda, con borde de colores. Tocarlo abre la
// hoja de beneficios de siempre (showPro → <ProUpgrade/>).
function ProBanner({
  esPro,
  onPress,
  t,
  styles,
}: {
  esPro: boolean;
  onPress: () => void;
  t: Theme;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  return (
    <GradientBorder radius={18} width={3}>
      <Pressable
        onPress={esPro ? undefined : onPress}
        disabled={esPro}
        accessibilityRole={esPro ? undefined : "button"}
        style={styles.pro}
      >
        <View style={styles.proHead}>
          <Sparkles size={16} color={t.colors.accent} />
          <Text style={styles.proBadge}>Pro</Text>
          {esPro ? (
            <View style={styles.proEstado}>
              <Check size={14} color={t.colors.accentText} />
              <Text style={styles.proEstadoText}>{tr("store.proBanner.activo")}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.proTitle}>Recallyah Pro</Text>
        <Text style={styles.proSub}>
          {esPro ? tr("store.proBanner.subEsPro") : tr("store.proBanner.subNoPro")}
        </Text>
        {!esPro ? <Text style={styles.proCta}>{tr("store.proBanner.verQueIncluye")}</Text> : null}
      </Pressable>
    </GradientBorder>
  );
}

// Tienda. Pro va PRIMERO (banner con borde de colores); tocarlo abre la hoja de
// beneficios de siempre. Después las billeteras y las secciones con carruseles.
// Espejo de `recallyah/frontend/src/features/coins/screens/StoreScreen.tsx`.
export default function TiendaScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { balances, listo } = useCoins();
  const { ownedSkus, comprar, catalog } = useStoreCatalog();
  const divisas = useDivisas();
  const gcoinIap = useGcoinPurchase();
  const skinItems = catalog.filter((c) => c.kind === "skin");

  const coin = useVw(0.11, { min: 34, max: 52 });
  const styles = useMemo(() => makeStyles(t, coin), [t, coin]);

  // Tamaño real del marco y el panel, para que la veta (SVG pattern) los tape.
  const [muebleSize, setMuebleSize] = useState({ w: 0, h: 0 });
  const [paneSize, setPaneSize] = useState({ w: 0, h: 0 });

  const esPro = !!user?.isPro;

  // Anuncios recompensados (AdMob). El hook precarga uno al entrar a la tienda,
  // así el botón responde al instante; el anuncio se muestra SOLO al tocarlo.
  //
  // Sin `AD_REWARD_SE_ACREDITA` la tarjeta no se dibuja, así que TAMPOCO se
  // precarga: pedir un anuncio que nadie va a poder mirar ensucia las métricas
  // de AdMob (fill rate, impresiones sin mostrar).
  const ads = useRewardedAds({ precargar: AD_REWARD_SE_ACREDITA });

  const verAnuncio = async () => {
    // Opt-in ANTES de lanzar el anuncio. No es adorno: la política de anuncios
    // recompensados de Google exige que el usuario elija verlo sabiendo qué
    // gana y que puede decir que no. El toque en la tarjeta abre esto, no el
    // video.
    const quiere = await dialogConfirm({
      title: tr("store.verAnuncio.titulo", { amount: AD_REWARD_GECKCOIN }),
      message: tr("store.verAnuncio.mensaje"),
      confirmText: tr("store.recompensaDiaria.verAnuncio"),
      cancelText: tr("store.recompensaDiaria.ahoraNo"),
    });
    if (!quiere) return;

    const r = await ads.ver();

    if (r.earned) {
      try {
        const watchId =
          globalThis.crypto?.randomUUID?.() ??
          `ad-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const s = await claimAdReward(watchId);
        qc.setQueryData(COINS_KEY, s);
        void dialogPremio({
          title: tr("store.verAnuncio.graciasTitulo"),
          coins: AD_REWARD_GECKCOIN,
          message: tr("store.verAnuncio.yaEnSaldo"),
          confirmText: tr("store.verAnuncio.genial"),
        });
      } catch {
        if (__DEV__) previewCredit(qc, AD_REWARD_GECKCOIN);
        void dialogError(tr("common.ups"), tr("store.verAnuncio.errorCargaMensaje"));
      }
      return;
    }
    if (r.error === "unavailable") {
      void dialogError(tr("store.verAnuncio.sinAnunciosTitulo"), tr("store.verAnuncio.sinAnunciosMensaje"));
    } else if (r.error === "load-failed") {
      void dialogError(
        tr("store.verAnuncio.errorCargaTitulo"),
        tr("store.verAnuncio.errorCargaMensaje"),
      );
    } else if (r.error === "show-failed") {
      void dialogError(tr("common.ups"), tr("store.recompensaDiaria.errorMostrarMensaje"));
    }
    // Si `error` es null y no ganó, lo cerró antes de terminar: no hay nada que
    // decirle, ya sabe lo que hizo.
  };

  // Botón de compra de madera (marrón en geckoins, dorado en gcoins) para las
  // secciones de inventario: potenciadores, fondos y cofres.
  const renderBuy: RenderBuy = (b) => (
    <BuyButton
      key={b.key}
      label={b.label}
      coinImg={b.currency === "gcoin" ? GCOIN : GECKCOIN}
      gold={b.currency === "gcoin"}
      busy={b.busy}
      disabled={b.disabled}
      onPress={b.onPress}
      t={t}
      styles={styles}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={styles.mueble}
          onLayout={(e) =>
            setMuebleSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
          }
        >
          <WoodFill colors={WOOD.frame} grain w={muebleSize.w} h={muebleSize.h} />

          {/* Tornillos en las 4 esquinas del marco (look de mueble). */}
          <CornerScrew styles={styles} pos={styles.screwTL} />
          <CornerScrew styles={styles} pos={styles.screwTR} />
          <CornerScrew styles={styles} pos={styles.screwBL} />
          <CornerScrew styles={styles} pos={styles.screwBR} />

          {/* Cartel colgante "TIENDA" sobre el travesaño de arriba del mueble. */}
          <View style={styles.signMount} pointerEvents="none">
            <View style={styles.ropes}>
              <View style={styles.rope} />
              <View style={styles.rope} />
            </View>
            <View style={styles.sign}>
              <WoodFill colors={WOOD.sign} />
              <Text style={styles.signText}>{tr("store.letrero").toUpperCase()}</Text>
            </View>
          </View>

          <View
            style={styles.pane}
            onLayout={(e) =>
              setPaneSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
            }
          >
            <WoodFill colors={WOOD.pane} grain w={paneSize.w} h={paneSize.h} />

            <View style={styles.head}>
              <Pressable
                onPress={() => router.back()}
                hitSlop={10}
                accessibilityLabel={tr("common.volver")}
                style={styles.back}
              >
                <WoodFill colors={WOOD.sign} />
                <ArrowLeft size={20} color={WOOD.cream} />
              </Pressable>
            </View>

            {/* Monedas PRIMERO, compactas. Cada una dice PARA QUÉ sirve (no cómo
                se consigue). Montos enteros. */}
            <View style={styles.wallet}>
              <View style={[styles.walletCard, styles.walletGecko]}>
                <View style={styles.coinWrap}>
                  <Image source={GECKCOIN} style={styles.walletCoin} resizeMode="contain" />
                  <CoinShine size={coin} />
                </View>
                <View style={styles.walletText}>
                  <Text style={styles.walletN} numberOfLines={1} adjustsFontSizeToFit>
                    {listo ? formatCoinsFull(balances.geckcoin) : "—"}
                  </Text>
                  <Text style={styles.walletDesc} numberOfLines={3}>
                    {tr("store.wallet.geckcoinDesc")}
                  </Text>
                </View>
              </View>

              <View style={[styles.walletCard, styles.walletGcoin]}>
                <View style={styles.coinWrap}>
                  <Image source={GCOIN} style={styles.walletCoin} resizeMode="contain" />
                  <CoinShine size={coin} />
                </View>
                <View style={styles.walletText}>
                  <Text style={styles.walletN} numberOfLines={1} adjustsFontSizeToFit>
                    {listo ? formatCoinsFull(balances.gcoin) : "—"}
                  </Text>
                  <Text style={styles.walletDesc} numberOfLines={3}>
                    {tr("store.wallet.gcoinDesc")}
                  </Text>
                </View>
              </View>
            </View>

            {/* Pro DESPUÉS de las monedas: banner con borde de colores. Al tocarlo
                abre la hoja de beneficios de siempre. */}
            <ProBanner esPro={esPro} onPress={() => showPro(null)} t={t} styles={styles} />

            {/* Potenciadores (Parte 10): protector y pociones de XP, en geckoins o gcoins. */}
            <View style={styles.section}>
              <SectionSign label={tr("inventario.seccion")} styles={styles} />
              <Text style={styles.sectSub}>{tr("inventario.seccionSub")}</Text>
              <Potenciadores renderBuy={renderBuy} />
            </View>

            {/* Cofres a la venta: se abren enseguida (pantalla completa). */}
            <View style={styles.section}>
              <SectionSign label={tr("inventario.cofresSeccion")} styles={styles} />
              <Text style={styles.sectSub}>{tr("inventario.cofresSub")}</Text>
              <CofresEnVenta renderBuy={renderBuy} />
            </View>

            {/* Fondos de Hábitos (mismo precio que los personajes). */}
            <View style={styles.section}>
              <SectionSign label={tr("inventario.fondosSeccion")} styles={styles} />
              <Text style={styles.sectSub}>{tr("inventario.fondosSub")}</Text>
              <FondosEnVenta renderBuy={renderBuy} />
            </View>

            {/* Paquetes de colores para las etiquetas. Se aplican en Rutinas →
                #tags; acá solo se compran. Carrusel (uno por vista, con puntos). */}
            <View style={styles.section}>
              <SectionSign label={tr("store.seccionColores")} styles={styles} />
              <Text style={styles.sectSub}>{tr("store.seccionColoresSub")}</Text>
              <PacksCarousel
                items={STORE_CATALOG}
                ownedSkus={ownedSkus}
                saldo={balances.geckcoin}
                onBuy={comprar}
                t={t}
                styles={styles}
              />
            </View>

            {/* Skins: diseños que se equipan a una etiqueta y pintan SUS eventos.
                Aparecen cuando el backend con la migración está corriendo. */}
            {skinItems.length > 0 ? (
              <View style={styles.section}>
                <SectionSign label={tr("store.seccionSkins")} styles={styles} />
                <Text style={styles.sectSub}>{tr("store.seccionSkinsSub")}</Text>
                <SkinsCarousel
                  items={skinItems}
                  ownedSkus={ownedSkus}
                  saldoGecko={balances.geckcoin}
                  saldoGcoin={balances.gcoin}
                  onBuy={comprar}
                  t={t}
                  styles={styles}
                />
              </View>
            ) : null}

            {/* Personajes de racha: comprar los geckos que no tenés (aparece tras
                3 días conectados). El backend ya lo persiste (reusa UserItem). */}
            <GeckoOffer />

            {/* Divisas: cambiar gcoin → geckcoin (FUNCIONA), recargar gcoin (IAP,
                aún sin conectar) y ganar geckcoins por anuncio. */}
            <View style={styles.section}>
              <SectionSign label={tr("store.seccionDivisas")} styles={styles} />
              <Text style={styles.sectSub}>
                {AD_REWARD_SE_ACREDITA
                  ? tr("store.seccionDivisasSubConAnuncio")
                  : tr("store.seccionDivisasSub")}
              </Text>

              {/* Rewarded de la tienda: el backend acredita POST /coins/ad-reward. */}
              {AD_REWARD_SE_ACREDITA ? (
                <AdCard
                  reward={AD_REWARD_GECKCOIN}
                  onPress={() => void verAnuncio()}
                  ocupado={ads.ocupado}
                  t={t}
                  styles={styles}
                />
              ) : null}

              <Text style={styles.divTitle}>{tr("store.recargarGcoin")}</Text>
              <View style={styles.bundles}>
                {divisas.iapPacks.map((p) => (
                  <IapPackCard
                    key={p.id}
                    pack={p}
                    precio={gcoinIap.precioDe(p.gcoin)}
                    busy={gcoinIap.comprando}
                    onPress={() => void gcoinIap.comprar(p)}
                    styles={styles}
                  />
                ))}
              </View>

              <Text style={styles.divTitle}>{tr("store.cambiarGcoinPorGeckcoin")}</Text>
              <View style={styles.bundles}>
                {divisas.conversionPacks.map((p) => (
                  <ConvertCard
                    key={p.id}
                    pack={p}
                    saldoGcoin={balances.gcoin}
                    bloqueado={divisas.cambiando}
                    onConvert={() => divisas.cambiar(p.id)}
                    styles={styles}
                  />
                ))}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

type Styles = ReturnType<typeof makeStyles>;

// Color representativo del preview de skin en la tienda (matiz base de los
// tintables). Lavanda ~ matiz 255; los fijos lo ignoran.
const SKIN_PREVIEW_COLOR = "#c4b3ee";

// Carrusel horizontal: una tarjeta por vista, se pasa con swipe (paging = ancho
// del propio ScrollView, que se mide con onLayout para caber dentro del panel).
function PacksCarousel({
  items,
  ownedSkus,
  saldo,
  onBuy,
  t,
  styles,
}: {
  items: readonly StoreCatalogItem[];
  ownedSkus: string[];
  saldo: number;
  onBuy: (sku: string) => Promise<unknown>;
  t: Theme;
  styles: Styles;
}) {
  const [w, setW] = useState(0);
  const [active, setActive] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={onLayout}
        onMomentumScrollEnd={(e) =>
          w > 0 && setActive(Math.round(e.nativeEvent.contentOffset.x / w))
        }
      >
        {items.map((item) => (
          <View key={item.sku} style={{ width: w }}>
            <PackCard
              item={item}
              owned={ownedSkus.includes(item.sku)}
              saldo={saldo}
              onBuy={onBuy}
              t={t}
              styles={styles}
            />
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {items.map((item, i) => (
          <View key={item.sku} style={[styles.dot, i === active ? styles.dotOn : null]} />
        ))}
      </View>
    </View>
  );
}

function SkinsCarousel({
  items,
  ownedSkus,
  saldoGecko,
  saldoGcoin,
  onBuy,
  t,
  styles,
}: {
  items: StoreCatalogItem[];
  ownedSkus: string[];
  saldoGecko: number;
  saldoGcoin: number;
  onBuy: (sku: string) => Promise<unknown>;
  t: Theme;
  styles: Styles;
}) {
  const [w, setW] = useState(0);
  const [active, setActive] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={onLayout}
        onMomentumScrollEnd={(e) =>
          w > 0 && setActive(Math.round(e.nativeEvent.contentOffset.x / w))
        }
      >
        {items.map((item) => (
          <View key={item.sku} style={{ width: w }}>
            <SkinCard
              item={item}
              owned={ownedSkus.includes(item.sku)}
              saldo={item.currency === "geckcoin" ? saldoGecko : saldoGcoin}
              onBuy={onBuy}
              t={t}
              styles={styles}
            />
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {items.map((item, i) => (
          <View key={item.sku} style={[styles.dot, i === active ? styles.dotOn : null]} />
        ))}
      </View>
    </View>
  );
}

function SkinCard({
  item,
  owned,
  saldo,
  onBuy,
  t,
  styles,
}: {
  item: StoreCatalogItem;
  owned: boolean;
  saldo: number;
  onBuy: (sku: string) => Promise<unknown>;
  t: Theme;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  const [busy, setBusy] = useState(false);
  const id = item.sku.replace("skin.", "");
  const isGecko = item.currency === "geckcoin";
  const alcanza = saldo >= item.price;
  // Nombre/descripción: CLAVE de traducción (catálogo estático) o texto
  // literal ya resuelto (catálogo del servidor, ver comentario de StoreState).
  const nombre = i18n.exists(item.name) ? tr(item.name) : item.name;
  const descripcion = i18n.exists(item.description) ? tr(item.description) : item.description;

  const doBuy = async () => {
    if (busy || owned) return;
    if (!(await confirmarCompra(item))) return;
    setBusy(true);
    try {
      await onBuy(item.sku);
      void dialogExito(tr("store.listoTitulo"), tr("store.skinCard.equiparlo"));
    } catch (e) {
      void dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("store.geckoOffer.errorCompra"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{nombre}</Text>
        {owned ? (
          <View style={styles.cardOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.cardOwnedText}>{tr("store.tuyo")}</Text>
          </View>
        ) : (
          <View style={styles.cardPriceRow}>
            <Text style={styles.cardPrice}>{item.price}</Text>
            <Image source={isGecko ? GECKCOIN : GCOIN} style={styles.cardCoin} resizeMode="contain" />
          </View>
        )}
      </View>

      <Text style={styles.cardDesc}>{descripcion}</Text>
      <EventPreview skinId={id} color={SKIN_PREVIEW_COLOR} />

      {!owned ? (
        <BuyButton
          label={alcanza ? tr("store.conseguirPor", { price: item.price }) : tr("store.noAlcanza")}
          coinImg={alcanza ? (isGecko ? GECKCOIN : GCOIN) : undefined}
          gold={!isGecko}
          busy={busy}
          disabled={busy || !alcanza}
          onPress={doBuy}
          t={t}
          styles={styles}
        />
      ) : null}
    </View>
  );
}

function PackCard({
  item,
  owned,
  saldo,
  onBuy,
  t,
  styles,
}: {
  item: StoreCatalogItem;
  owned: boolean;
  saldo: number;
  onBuy: (sku: string) => Promise<unknown>;
  t: Theme;
  styles: Styles;
}) {
  const { t: tr } = useTranslation();
  const [busy, setBusy] = useState(false);
  const colores = PAID_COLORS.filter((c) => c.sku === item.sku);
  const alcanza = saldo >= item.price;
  const nombre = i18n.exists(item.name) ? tr(item.name) : item.name;
  const descripcion = i18n.exists(item.description) ? tr(item.description) : item.description;

  const doBuy = async () => {
    if (busy || owned) return;
    if (!(await confirmarCompra(item))) return;
    setBusy(true);
    try {
      await onBuy(item.sku);
      void dialogExito(tr("store.listoTitulo"), tr("store.packCard.aplicarlo"));
    } catch (e) {
      void dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("store.geckoOffer.errorCompra"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{nombre}</Text>
        {owned ? (
          <View style={styles.cardOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.cardOwnedText}>{tr("store.tuyo")}</Text>
          </View>
        ) : (
          <View style={styles.cardPriceRow}>
            <Text style={styles.cardPrice}>{item.price}</Text>
            <Image source={GECKCOIN} style={styles.cardCoin} resizeMode="contain" />
          </View>
        )}
      </View>

      <Text style={styles.cardDesc}>{descripcion}</Text>

      {colores[0] ? <EventPreview color={colores[0].value} /> : null}

      <View style={styles.swatches}>
        {colores.map((c) => (
          <View key={c.value} style={[styles.swatch, { backgroundColor: c.value }]}>
            <View
              style={[StyleSheet.absoluteFill, { borderRadius: 999, overflow: "hidden" }]}
              pointerEvents="none"
            >
              <TagTexture hex={c.value} rgb={c.rgb} />
            </View>
          </View>
        ))}
      </View>

      {!owned ? (
        <BuyButton
          label={alcanza ? tr("store.conseguirPor", { price: item.price }) : tr("store.noAlcanza")}
          coinImg={alcanza ? GECKCOIN : undefined}
          busy={busy}
          disabled={busy || !alcanza}
          onPress={doBuy}
          t={t}
          styles={styles}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme, coin: number) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: "#49382a" },
    body: { flexGrow: 1 },

    // --- Mueble (pantalla completa en el móvil: sin margen ni esquinas) ---
    mueble: {
      flexGrow: 1,
      paddingTop: 66,
      padding: 18,
      backgroundColor: "#49382a",
    },
    pane: {
      borderRadius: 14,
      padding: t.spacing.md,
      overflow: "hidden",
      gap: t.spacing.md,
    },

    // Cartel colgante
    signMount: { position: "absolute", top: 12, left: 0, right: 0, alignItems: "center", zIndex: 3 },
    ropes: { flexDirection: "row", columnGap: 108, marginBottom: -2 },
    rope: { width: 3, height: 15, backgroundColor: "#5a4630", borderRadius: 2 },
    sign: {
      height: 42,
      paddingHorizontal: 34,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: WOOD.border,
      borderTopColor: WOOD.edge,
      borderBottomWidth: 4,
      borderBottomColor: WOOD.lip,
      backgroundColor: "#59452f",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...SHADOW.raised,
    },
    signText: {
      color: WOOD.cream,
      fontFamily: brandFonts.h800,
      fontSize: t.fontSize.brand,
      letterSpacing: 6,
    },

    head: { flexDirection: "row" },
    back: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: WOOD.border,
      borderTopColor: WOOD.edge,
      borderBottomWidth: 3,
      borderBottomColor: WOOD.lip,
      backgroundColor: "#59452f",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...SHADOW.card,
    },

    // --- Tornillos de esquina del marco ---
    frameScrew: {
      position: "absolute",
      width: 13,
      height: 13,
      borderRadius: 999,
      backgroundColor: "#7d6b4f",
      borderWidth: 1,
      borderColor: "rgba(0,0,0,0.55)",
      ...SHADOW.card,
    },
    screwCrossH: {
      position: "absolute",
      left: 2,
      top: 4.7,
      width: 7,
      height: 1.6,
      borderRadius: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    screwCrossV: {
      position: "absolute",
      left: 4.7,
      top: 2,
      width: 1.6,
      height: 7,
      borderRadius: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    screwHi: {
      position: "absolute",
      top: 2,
      left: 3,
      width: 5,
      height: 2,
      borderRadius: 999,
      backgroundColor: "rgba(255,255,255,0.28)",
    },
    screwTL: { top: 8, left: 8 },
    screwTR: { top: 8, right: 8 },
    screwBL: { bottom: 8, left: 8 },
    screwBR: { bottom: 8, right: 8 },

    // --- Billeteras (oscuras, sobre la madera) ---
    wallet: { flexDirection: "row", gap: t.spacing.sm },
    walletCard: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
      paddingVertical: t.spacing.sm,
      paddingHorizontal: t.spacing.sm,
      backgroundColor: "#141019",
      borderRadius: t.radius.lg,
      borderWidth: 1.5,
      overflow: "hidden",
      ...SHADOW.card,
    },
    walletGecko: { borderColor: "rgba(174,185,198,0.55)" },
    walletGcoin: { borderColor: "rgba(240,212,138,0.6)" },
    coinWrap: { alignItems: "center", justifyContent: "center" },
    walletCoin: { width: coin, height: coin },
    walletText: { flex: 1, minWidth: 0 },
    walletN: {
      color: "#f4f5f7",
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      letterSpacing: -0.5,
    },
    walletDesc: {
      color: "#9297a1",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
      marginTop: 1,
    },

    // --- Sección + letrero ---
    section: { gap: t.spacing.sm },
    sect: {
      height: 42,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: WOOD.border,
      borderTopColor: WOOD.edge,
      borderBottomWidth: 4,
      borderBottomColor: WOOD.lip,
      backgroundColor: "#59452f",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...SHADOW.raised,
    },
    sectText: {
      color: WOOD.cream,
      fontFamily: brandFonts.h800,
      fontSize: t.fontSize.card,
    },
    screw: {
      position: "absolute",
      width: 8,
      height: 8,
      borderRadius: 999,
      backgroundColor: WOOD.screw,
      borderWidth: 1,
      borderColor: "rgba(0,0,0,0.45)",
    },
    screwL: { left: 10 },
    screwR: { right: 10 },
    sectSub: {
      color: WOOD.cream,
      opacity: 0.85,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      marginTop: -2,
    },

    // --- Tarjeta de producto ---
    card: {
      backgroundColor: WOOD.card,
      borderRadius: t.radius.lg,
      padding: t.spacing.lg,
      gap: t.spacing.sm,
      borderTopWidth: 1,
      borderTopColor: "rgba(255,255,255,0.06)",
      ...SHADOW.card,
    },
    cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    cardName: { color: WOOD.ink, fontSize: t.fontSize.card, fontFamily: brandFonts.h800 },
    cardPriceRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    cardCoin: { width: 18, height: 18 },
    cardPrice: { color: WOOD.ink, fontSize: t.fontSize.small, fontFamily: brandFonts.h800 },
    cardOwned: { flexDirection: "row", alignItems: "center", gap: 4 },
    cardOwnedText: { color: t.colors.doneText, fontSize: t.fontSize.small, fontFamily: brandFonts.h700 },
    cardDesc: { color: WOOD.inkSoft, fontSize: t.fontSize.small, fontFamily: brandFonts.body },

    swatches: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 2 },
    swatch: { width: 30, height: 30, borderRadius: 999, borderWidth: 2, borderColor: WOOD.card },

    // --- Botón Conseguir de madera ---
    buy: {
      marginTop: t.spacing.xs,
      paddingVertical: 12,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderBottomWidth: 4,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...SHADOW.raised,
    },
    buyBrown: {
      borderColor: WOOD.border,
      borderTopColor: "rgba(255,255,255,0.28)",
      borderBottomColor: WOOD.lip,
      backgroundColor: "#5e472f",
    },
    buyGold: {
      borderColor: WOOD.goldBorder,
      borderTopColor: "rgba(255,255,255,0.5)",
      borderBottomColor: "#5a3e17",
      backgroundColor: "#8a6621",
    },
    buyOff: { opacity: 0.5 },
    buyInner: { flexDirection: "row", alignItems: "center", gap: 6 },
    buyCoin: { width: 18, height: 18 },
    buyText: { color: WOOD.buyInk, fontFamily: brandFonts.h800, fontSize: 14, letterSpacing: 0.3 },
    buyTextGold: { color: WOOD.goldInk },

    // --- Pro ---
    pro: {
      padding: t.spacing.lg,
      backgroundColor: "#181521",
    },
    proHead: { flexDirection: "row", alignItems: "center", gap: 6 },
    proBadge: {
      color: t.colors.accentText,
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h800,
      letterSpacing: 0.5,
    },
    proEstado: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto" },
    proEstadoText: { color: t.colors.accentText, fontSize: t.fontSize.meta, fontFamily: brandFonts.h700 },
    proTitle: {
      color: WOOD.ink,
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      marginTop: t.spacing.sm,
    },
    proSub: {
      color: WOOD.inkSoft,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      marginTop: t.spacing.xxs,
    },
    proCta: {
      color: t.colors.accentText,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.h700,
      marginTop: t.spacing.md,
    },

    // --- Divisas (recarga + anuncios) ---
    adCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      backgroundColor: WOOD.card,
      borderRadius: t.radius.lg,
      padding: t.spacing.md,
      borderWidth: 1,
      borderColor: "rgba(89,192,127,0.55)",
      ...SHADOW.card,
    },
    adIcon: {
      width: 42,
      height: 42,
      borderRadius: 999,
      backgroundColor: "#59c07f",
      alignItems: "center",
      justifyContent: "center",
    },
    adTitle: { color: WOOD.ink, fontSize: t.fontSize.card, fontFamily: brandFonts.h800 },
    adSub: {
      color: WOOD.inkSoft,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      marginTop: 1,
    },
    adReward: { alignItems: "flex-end" },
    adFree: {
      color: "#0c1a12",
      backgroundColor: "#59c07f",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h800,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      overflow: "hidden",
      letterSpacing: 0.5,
    },
    adRewardRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4 },
    adCoin: { width: 16, height: 16 },
    adPlus: { color: WOOD.ink, fontSize: t.fontSize.small, fontFamily: brandFonts.h800 },

    bundles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    bundle: {
      flexBasis: "30%",
      flexGrow: 1,
      alignItems: "center",
      backgroundColor: WOOD.card,
      borderRadius: t.radius.lg,
      paddingVertical: t.spacing.md,
      paddingHorizontal: 4,
      borderWidth: 1,
      borderColor: "rgba(0,0,0,0.3)",
      ...SHADOW.card,
    },
    bundleBest: { borderColor: "rgba(231,201,140,0.75)", borderWidth: 1.5 },
    bundleCoin: { width: 58, height: 58 },
    bundleAmount: {
      color: WOOD.ink,
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
    },
    bundleLabel: { color: WOOD.inkSoft, fontSize: t.fontSize.meta, fontFamily: brandFonts.body },
    bundleBuy: {
      marginTop: "auto",
      alignSelf: "stretch",
      alignItems: "center",
      backgroundColor: "#59c07f",
      borderRadius: t.radius.md,
      paddingVertical: 9,
      // Labio inferior tipo sticker, igual que los pills Hoy/Semana (accent +
      // borde inferior más oscuro) — es el relieve que llama la atención en la app.
      borderBottomWidth: 4,
      borderBottomColor: "#2f8a52",
      ...SHADOW.card,
    },
    // Hundido al tocar: baja y el labio casi desaparece (como proPressed).
    bundleBuyPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
    bundleBuyText: { color: "#08160d", fontSize: t.fontSize.body, fontFamily: brandFonts.h800 },
    bundleBonus: {
      marginTop: 2,
      backgroundColor: "rgba(89,192,127,0.92)",
      color: "#0c1a12",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h800,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
      overflow: "hidden",
    },
    shopImgWrap: {
      width: 78,
      height: 78,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
    },
    shopImg: { width: 64, height: 64 },
    shopAmountRow: { flexDirection: "row", alignItems: "center", gap: 3 },
    shopAmountCoin: { width: 16, height: 16 },
    popBadge: {
      backgroundColor: "#e7c98c",
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 1,
      marginBottom: 3,
    },
    popBadgeText: { color: "#4a340f", fontSize: 8, fontFamily: brandFonts.h800, letterSpacing: 0.3 },
    divTitle: {
      color: WOOD.cream,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.h800,
      marginTop: t.spacing.xs,
    },

    // --- Cambio gcoin → geckcoin (mismas tarjetas de grilla que la recarga) ---
    convCostRow: { flexDirection: "row", alignItems: "center", gap: 3 },
    convCostCoin: { width: 14, height: 14 },
    convCost: { color: WOOD.inkSoft, fontSize: t.fontSize.small, fontFamily: brandFonts.h700 },
    convBuy: { backgroundColor: "#e7c98c", borderBottomColor: "#9c7a2b" },
    convBuyText: { color: "#4a340f" },
    convBtnOff: { opacity: 0.45 },

    dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: t.spacing.md },
    dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: WOOD.dot },
    dotOn: { backgroundColor: WOOD.dotOn, width: 18 },
  });
