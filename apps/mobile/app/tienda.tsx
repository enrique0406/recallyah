import { useId, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ApiError } from "@recallyah/api-client";
import { ArrowLeft, Check, Sparkles } from "lucide-react-native";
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
import { useCoins } from "../src/features/coins/useCoins";
import { formatCoinsFull } from "../src/features/coins/formatCoins";
import { useStoreCatalog } from "../src/features/store/useStoreCatalog";

const GECKCOIN = require("../assets/coins/geckcoin.png");
const GCOIN = require("../assets/coins/gcoin.png");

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
};

// Relleno de madera: degradado vertical que llena el contenedor. Va de PRIMERO
// (debajo del contenido). El contenedor debe tener overflow:'hidden' para que
// respete su borderRadius.
function WoodFill({ colors }: { colors: readonly [string, string] }) {
  const id = "wf" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="1" stopColor={colors[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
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
          {coinImg ? <Image source={coinImg} style={styles.buyCoin} resizeMode="contain" /> : null}
          <Text style={[styles.buyText, gold && styles.buyTextGold]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Tienda. Todo va dentro del MUEBLE de madera (marco + panel + cartel colgante
// "TIENDA"): billeteras arriba, las secciones con sus carruseles, y Pro abajo.
// Espejo de `recallyah/frontend/src/features/coins/screens/StoreScreen.tsx`.
export default function TiendaScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { balances, listo } = useCoins();
  const { ownedSkus, comprar, catalog } = useStoreCatalog();
  const skinItems = catalog.filter((c) => c.kind === "skin");

  const coin = useVw(0.14, { min: 44, max: 72 });
  const styles = useMemo(() => makeStyles(t, coin), [t, coin]);

  const esPro = !!user?.isPro;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mueble}>
          <WoodFill colors={WOOD.frame} />

          {/* Cartel colgante "TIENDA" sobre el travesaño de arriba del mueble. */}
          <View style={styles.signMount} pointerEvents="none">
            <View style={styles.ropes}>
              <View style={styles.rope} />
              <View style={styles.rope} />
            </View>
            <View style={styles.sign}>
              <WoodFill colors={WOOD.sign} />
              <Text style={styles.signText}>TIENDA</Text>
            </View>
          </View>

          <View style={styles.pane}>
            <WoodFill colors={WOOD.pane} />

            <View style={styles.head}>
              <Pressable
                onPress={() => router.back()}
                hitSlop={10}
                accessibilityLabel="Volver"
                style={styles.back}
              >
                <WoodFill colors={WOOD.sign} />
                <ArrowLeft size={20} color={WOOD.cream} />
              </Pressable>
            </View>

            {/* Montos ENTEROS (no compactados): el saldo exacto es lo que uno
                viene a ver al abrir la tienda. */}
            <View style={styles.wallet}>
              <View style={styles.walletCard}>
                <Image source={GECKCOIN} style={styles.walletCoin} resizeMode="contain" />
                <Text style={styles.walletN}>{listo ? formatCoinsFull(balances.geckcoin) : "—"}</Text>
                <Text style={styles.walletLabel}>geckcoin</Text>
                <Text style={styles.walletHint}>Se ganan cumpliendo tu día</Text>
              </View>

              <View style={styles.walletCard}>
                <Image source={GCOIN} style={styles.walletCoin} resizeMode="contain" />
                <Text style={styles.walletN}>{listo ? formatCoinsFull(balances.gcoin) : "—"}</Text>
                <Text style={styles.walletLabel}>gcoin</Text>
                <Text style={styles.walletHint}>Vienen con Pro</Text>
              </View>
            </View>

            {/* Paquetes de colores para las etiquetas. Se aplican en Rutinas →
                #tags; acá solo se compran. Carrusel (uno por vista, con puntos). */}
            <View style={styles.section}>
              <SectionSign label="Colores de etiqueta" styles={styles} />
              <Text style={styles.sectSub}>
                Los colores nuevos no suman etiquetas: le cambian el look a las que ya tenés.
              </Text>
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
                <SectionSign label="Skins de evento" styles={styles} />
                <Text style={styles.sectSub}>
                  Diseños para tus etiquetas: se ven en los eventos que las usan. Equipalos desde el
                  picker de estilo de la etiqueta.
                </Text>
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

            {/* Pro vive acá: es donde uno espera encontrar lo que se compra. La
                hoja es la MISMA de siempre (<ProUpgrade/> la monta). */}
            <Pressable
              onPress={esPro ? undefined : () => showPro(null)}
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
                    <Text style={styles.proEstadoText}>Activo</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.proTitle}>Recallyah Pro</Text>
              <Text style={styles.proSub}>
                {esPro
                  ? "Eventos, etiquetas e IA sin límites. Gracias por el apoyo."
                  : "Eventos ilimitados, todos los colores de etiqueta e IA sin tope diario."}
              </Text>

              {!esPro ? <Text style={styles.proCta}>Ver qué incluye</Text> : null}
            </Pressable>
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
  const [busy, setBusy] = useState(false);
  const id = item.sku.replace("skin.", "");
  const isGecko = item.currency === "geckcoin";
  const alcanza = saldo >= item.price;

  const doBuy = async () => {
    if (busy || owned) return;
    setBusy(true);
    try {
      await onBuy(item.sku);
      Alert.alert("¡Listo!", "Equipalo a una etiqueta desde su picker de estilo (botón de paleta).");
    } catch (e) {
      Alert.alert("Ups", e instanceof ApiError ? e.message : "No se pudo completar la compra.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{item.name}</Text>
        {owned ? (
          <View style={styles.cardOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.cardOwnedText}>Tuyo</Text>
          </View>
        ) : (
          <View style={styles.cardPriceRow}>
            <Image source={isGecko ? GECKCOIN : GCOIN} style={styles.cardCoin} resizeMode="contain" />
            <Text style={styles.cardPrice}>{item.price}</Text>
          </View>
        )}
      </View>

      <Text style={styles.cardDesc}>{item.description}</Text>
      <EventPreview skinId={id} color={SKIN_PREVIEW_COLOR} title="Gimnasio" />

      {!owned ? (
        <BuyButton
          label={alcanza ? `Conseguir por ${item.price}` : "No te alcanza"}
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
  const [busy, setBusy] = useState(false);
  const colores = PAID_COLORS.filter((c) => c.sku === item.sku);
  const alcanza = saldo >= item.price;

  const doBuy = async () => {
    if (busy || owned) return;
    setBusy(true);
    try {
      await onBuy(item.sku);
      Alert.alert("¡Listo!", "Aplicalo a una etiqueta desde Rutinas → #tags.");
    } catch (e) {
      Alert.alert("Ups", e instanceof ApiError ? e.message : "No se pudo completar la compra.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardName}>{item.name}</Text>
        {owned ? (
          <View style={styles.cardOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.cardOwnedText}>Tuyo</Text>
          </View>
        ) : (
          <View style={styles.cardPriceRow}>
            <Image source={GECKCOIN} style={styles.cardCoin} resizeMode="contain" />
            <Text style={styles.cardPrice}>{item.price}</Text>
          </View>
        )}
      </View>

      <Text style={styles.cardDesc}>{item.description}</Text>

      {colores[0] ? <EventPreview color={colores[0].value} title="Gimnasio" /> : null}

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
          label={alcanza ? `Conseguir por ${item.price}` : "No te alcanza"}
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
    safe: { flex: 1, backgroundColor: WOOD.screen },
    body: { padding: t.spacing.sm, gap: t.spacing.md },

    // --- Mueble ---
    mueble: {
      borderRadius: 22,
      paddingTop: 66,
      padding: 18,
      overflow: "hidden",
      ...t.shadow.card,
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
      height: 40,
      paddingHorizontal: 34,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: WOOD.border,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...t.shadow.card,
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
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },

    // --- Billeteras (oscuras, sobre la madera) ---
    wallet: { flexDirection: "row", gap: t.spacing.md },
    walletCard: {
      flex: 1,
      alignItems: "center",
      paddingVertical: t.spacing.lg,
      paddingHorizontal: t.spacing.sm,
      backgroundColor: WOOD.card,
      borderRadius: t.radius.lg,
      borderBottomWidth: 3,
      borderBottomColor: "rgba(0,0,0,0.45)",
      ...t.shadow.card,
    },
    walletCoin: { width: coin, height: coin },
    walletN: {
      color: WOOD.ink,
      fontSize: t.fontSize.stat,
      fontFamily: brandFonts.h800,
      letterSpacing: -0.5,
      marginTop: t.spacing.sm,
    },
    walletLabel: { color: WOOD.ink, fontSize: t.fontSize.small, fontFamily: brandFonts.h700 },
    walletHint: {
      color: "#9aa0a6",
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
      textAlign: "center",
      marginTop: t.spacing.xxs,
    },

    // --- Sección + letrero ---
    section: { gap: t.spacing.sm },
    sect: {
      height: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: WOOD.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...t.shadow.card,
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
      ...t.shadow.card,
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
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    buyBrown: { borderColor: WOOD.border },
    buyGold: { borderColor: WOOD.goldBorder },
    buyOff: { opacity: 0.5 },
    buyInner: { flexDirection: "row", alignItems: "center", gap: 6 },
    buyCoin: { width: 18, height: 18 },
    buyText: { color: WOOD.buyInk, fontFamily: brandFonts.h800, fontSize: 14, letterSpacing: 0.3 },
    buyTextGold: { color: WOOD.goldInk },

    // --- Pro ---
    pro: {
      padding: t.spacing.lg,
      backgroundColor: WOOD.card,
      borderRadius: t.radius.lg,
      borderBottomWidth: 3,
      borderBottomColor: "rgba(0,0,0,0.45)",
      ...t.shadow.card,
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

    dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: t.spacing.md },
    dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: WOOD.dot },
    dotOn: { backgroundColor: WOOD.dotOn, width: 18 },
  });
