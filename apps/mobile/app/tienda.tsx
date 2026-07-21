import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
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
  tagInk,
  type StoreCatalogItem,
} from "../src/theme/theme";
import { TagTexture } from "../src/theme/TagTexture";
import { hexToRgb } from "../src/features/habits/tags";
import { EventPreview } from "../src/features/skins/EventPreview";
import { TAB_BAR_CLEARANCE } from "../src/shell/AppTabBar";
import { useAuth } from "../src/auth/AuthContext";
import { showPro } from "../src/features/config/pro";
import { useCoins } from "../src/features/coins/useCoins";
import { formatCoinsFull } from "../src/features/coins/formatCoins";
import { useStoreCatalog } from "../src/features/store/useStoreCatalog";

const GECKCOIN = require("../assets/coins/geckcoin.png");
const GCOIN = require("../assets/coins/gcoin.png");

// Tienda. Hoy es un ESQUELETO a propósito: los dos saldos y la tarjeta de Pro.
//
// No hay catálogo porque no hay nada que vender todavía — las paletas de
// hashtag, los efectos de racha, los marcos y los temas NO existen como
// funcionalidad. Inventar una vitrina con ítems que no se pueden aplicar es
// prometer algo que la app no hace.
//
// Espejo de `recallyah/frontend/src/features/coins/screens/StoreScreen.tsx`.
export default function TiendaScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { balances, listo } = useCoins();
  const { ownedSkus, comprar, catalog } = useStoreCatalog();
  // Skins vendibles = items del catálogo del server con kind:'skin' (aparecen al
  // reiniciar el backend con la migración; antes de eso, vacío).
  const skinItems = catalog.filter((c) => c.kind === "skin");

  const coin = useVw(0.14, { min: 44, max: 72 });
  const styles = useMemo(() => makeStyles(t, coin), [t, coin]);

  const esPro = !!user?.isPro;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Volver">
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.title}>Tienda</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Acá los montos van ENTEROS, no compactados: la cápsula del HUD tiene
            que caber en una barra angosta, la tienda no. Y el saldo exacto es
            justo lo que uno viene a ver cuando abre la tienda. */}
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

        {/* Pro vive ACÁ desde que se retiró el botón flotante: es donde uno
            espera encontrar lo que se compra. La hoja es la MISMA de siempre
            (<ProUpgrade/> la sigue montando), así que el precio, el flujo de
            compra y el "restaurar compras" no se duplican. */}
        <Pressable
          onPress={esPro ? undefined : () => showPro(null)}
          disabled={esPro}
          accessibilityRole={esPro ? undefined : "button"}
          style={({ pressed }) => [
            styles.pro,
            pressed && !esPro && styles.proPressed,
          ]}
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

        {/* Paquetes de colores para las etiquetas. El aplicar (elegir en qué
            etiqueta) vive en Rutinas → #tags; acá solo se compran. Van en un
            carrusel horizontal (uno a la vez, con puntos), igual que la web. */}
        <View style={styles.packs}>
          <Text style={styles.packsTitle}>Colores de etiqueta</Text>
          <Text style={styles.packsSub}>
            Los colores nuevos no suman etiquetas: le cambian el look a las que ya tenés.
          </Text>
          <PacksCarousel
            items={STORE_CATALOG}
            ownedSkus={ownedSkus}
            saldo={balances.geckcoin}
            onBuy={comprar}
            pad={t.spacing.lg}
            t={t}
            styles={styles}
          />
        </View>

        {/* Skins: diseños que se equipan a una etiqueta y pintan SUS eventos.
            Aparecen cuando el backend con la migración está corriendo. */}
        {skinItems.length > 0 ? (
          <View style={styles.packs}>
            <Text style={styles.packsTitle}>Skins de evento</Text>
            <Text style={styles.packsSub}>
              Diseños para tus etiquetas: se ven en los eventos que las usan. Equipalos desde el
              picker de estilo de la etiqueta.
            </Text>
            <SkinsCarousel
              items={skinItems}
              ownedSkus={ownedSkus}
              saldoGecko={balances.geckcoin}
              saldoGcoin={balances.gcoin}
              onBuy={comprar}
              pad={t.spacing.lg}
              t={t}
              styles={styles}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

type Styles = ReturnType<typeof makeStyles>;

// Color representativo del preview de skin en la tienda (matiz base de los
// tintables). Lavanda ~ matiz 255; los fijos lo ignoran.
const SKIN_PREVIEW_COLOR = "#c4b3ee";

// Carrusel horizontal de skins (mismo patrón que PacksCarousel).
function SkinsCarousel({
  items,
  ownedSkus,
  saldoGecko,
  saldoGcoin,
  onBuy,
  pad,
  t,
  styles,
}: {
  items: StoreCatalogItem[];
  ownedSkus: string[];
  saldoGecko: number;
  saldoGcoin: number;
  onBuy: (sku: string) => Promise<unknown>;
  pad: number;
  t: Theme;
  styles: Styles;
}) {
  const { width } = useWindowDimensions();
  const [active, setActive] = useState(0);
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -pad }}
        onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {items.map((item) => (
          <View key={item.sku} style={{ width, paddingHorizontal: pad }}>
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

  const comprar = async () => {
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
    <View style={styles.pack}>
      <View style={styles.packHead}>
        <Text style={styles.packName}>{item.name}</Text>
        {owned ? (
          <View style={styles.packOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.packOwnedText}>Tuyo</Text>
          </View>
        ) : (
          <View style={styles.packPriceRow}>
            <Image source={isGecko ? GECKCOIN : GCOIN} style={styles.packCoin} resizeMode="contain" />
            <Text style={styles.packPrice}>{item.price}</Text>
          </View>
        )}
      </View>

      <Text style={styles.packDesc}>{item.description}</Text>
      {/* Ejemplo de un evento real con el skin puesto (no el skin "seco"). */}
      <EventPreview skinId={id} color={SKIN_PREVIEW_COLOR} title="Gimnasio" />

      {!owned ? (
        <Pressable
          style={[styles.packBuy, !alcanza && styles.packBuyOff]}
          onPress={comprar}
          disabled={busy || !alcanza}
        >
          {busy ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.packBuyText}>
              {alcanza ? `Conseguir por ${item.price}` : "No te alcanza"}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

// Carrusel horizontal de paquetes: uno por pantalla, se pasa con swipe, con
// puntos debajo (espejo del Carousel del web). El `marginHorizontal:-pad` rompe
// el padding del cuerpo para que cada slide ocupe el ancho completo y el paging
// enganche justo.
function PacksCarousel({
  items,
  ownedSkus,
  saldo,
  onBuy,
  pad,
  t,
  styles,
}: {
  items: readonly StoreCatalogItem[];
  ownedSkus: string[];
  saldo: number;
  onBuy: (sku: string) => Promise<unknown>;
  pad: number;
  t: Theme;
  styles: Styles;
}) {
  const { width } = useWindowDimensions();
  const [active, setActive] = useState(0);

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -pad }}
        onMomentumScrollEnd={(e) =>
          setActive(Math.round(e.nativeEvent.contentOffset.x / width))
        }
      >
        {items.map((item) => (
          <View key={item.sku} style={{ width, paddingHorizontal: pad }}>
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

// Tarjeta de un paquete: nombre, precio (o "Tuyo"), los 6 colores con su textura
// y el botón de compra. Espejo de PackCard del web.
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

  const comprar = async () => {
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
    <View style={styles.pack}>
      <View style={styles.packHead}>
        <Text style={styles.packName}>{item.name}</Text>
        {owned ? (
          <View style={styles.packOwned}>
            <Check size={14} color={t.colors.doneText} />
            <Text style={styles.packOwnedText}>Tuyo</Text>
          </View>
        ) : (
          <View style={styles.packPriceRow}>
            <Image source={GECKCOIN} style={styles.packCoin} resizeMode="contain" />
            <Text style={styles.packPrice}>{item.price}</Text>
          </View>
        )}
      </View>

      <Text style={styles.packDesc}>{item.description}</Text>

      {/* Ejemplo de un evento con el primer color del paquete (color + textura). */}
      {colores[0] ? <EventPreview color={colores[0].value} title="Gimnasio" /> : null}

      <View style={styles.packSwatches}>
        {colores.map((c) => (
          <View key={c.value} style={[styles.packSwatch, { backgroundColor: c.value }]}>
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
        <Pressable
          style={[styles.packBuy, !alcanza && styles.packBuyOff]}
          onPress={comprar}
          disabled={busy || !alcanza}
        >
          {busy ? (
            <ActivityIndicator color={t.colors.onAccent} />
          ) : (
            <Text style={styles.packBuyText}>
              {alcanza ? `Conseguir por ${item.price}` : "No te alcanza"}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme, coin: number) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: t.spacing.lg,
      paddingTop: 6,
      paddingBottom: 14,
    },
    title: { fontSize: 24, fontFamily: brandFonts.h800, color: t.colors.text },
    body: { paddingHorizontal: t.spacing.lg, gap: t.spacing.md },

    wallet: { flexDirection: "row", gap: t.spacing.md },
    walletCard: {
      flex: 1,
      alignItems: "center",
      paddingVertical: t.spacing.lg,
      paddingHorizontal: t.spacing.sm,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      ...t.shadow.card,
    },
    walletCoin: { width: coin, height: coin },
    walletN: {
      color: t.colors.text,
      fontSize: t.fontSize.stat,
      fontFamily: brandFonts.h800,
      letterSpacing: -0.5,
      marginTop: t.spacing.sm,
    },
    walletLabel: {
      color: t.colors.text,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.h700,
    },
    walletHint: {
      color: t.colors.textFaint,
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
      textAlign: "center",
      marginTop: t.spacing.xxs,
    },

    pro: {
      padding: t.spacing.lg,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      ...t.shadow.card,
    },
    proPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
    proHead: { flexDirection: "row", alignItems: "center", gap: 6 },
    proBadge: {
      color: t.colors.accentText,
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h800,
      letterSpacing: 0.5,
    },
    proEstado: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto" },
    proEstadoText: {
      color: t.colors.accentText,
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
    },
    proTitle: {
      color: t.colors.text,
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      marginTop: t.spacing.sm,
    },
    proSub: {
      color: t.colors.textSoft,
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

    packs: { gap: t.spacing.sm },
    packsTitle: {
      color: t.colors.text,
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      letterSpacing: -0.3,
    },
    packsSub: {
      color: t.colors.textSoft,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      marginTop: -2,
      marginBottom: t.spacing.xs,
    },
    pack: {
      padding: t.spacing.lg,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      gap: t.spacing.sm,
      ...t.shadow.card,
    },
    packHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    packName: { color: t.colors.text, fontSize: t.fontSize.card, fontFamily: brandFonts.h700 },
    packPriceRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    packCoin: { width: 18, height: 18 },
    packPrice: { color: t.colors.text, fontSize: t.fontSize.small, fontFamily: brandFonts.h800 },
    packOwned: { flexDirection: "row", alignItems: "center", gap: 4 },
    packOwnedText: { color: t.colors.doneText, fontSize: t.fontSize.small, fontFamily: brandFonts.h700 },
    packDesc: { color: t.colors.textSoft, fontSize: t.fontSize.small, fontFamily: brandFonts.body },
    packSwatches: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 2 },
    packSwatch: {
      width: 30,
      height: 30,
      borderRadius: 999,
      borderWidth: 2,
      borderColor: t.colors.surface,
    },
    packBuy: {
      marginTop: t.spacing.xs,
      paddingVertical: 12,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    packBuyOff: { opacity: 0.4 },
    packBuyText: { color: t.colors.onAccent, fontFamily: brandFonts.h700, fontSize: 14 },

    dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: t.spacing.md },
    dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: t.colors.border },
    dotOn: { backgroundColor: t.colors.accent, width: 18 },
  });
