import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { Check } from "lucide-react-native";
import { brandFonts } from "../../theme/fonts";
import { dialogConfirm, dialogError, dialogExito } from "../../shell/dialog";
import { playFx } from "../../lib/sound";
import { COINS_KEY } from "../coins/api";
import { FONDOS, type Fondo } from "../habits/fondos";
import { CHESTS_KEY, type ChestKind } from "../chests/api";
import { CHEST_BG } from "../chests/ChestBackground";
import { showChests } from "../chests/ChestScreen";
import { INVENTORY_KEY, buyChest, buyFondo, fetchInventory, type Currency } from "./api";
import type { RenderBuy } from "./Potenciadores";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const chestImg = require("../../../assets/cofre/cofre-cerrado.png");
/* eslint-disable @typescript-eslint/no-require-imports */
const FONDO_THUMB: Record<string, number> = {
  bosque: require("../../../assets/fondos/bosque.jpg"),
  castillo: require("../../../assets/fondos/castillo.jpg"),
  pagoda: require("../../../assets/fondos/pagoda.jpg"),
  volcan: require("../../../assets/fondos/volcan.jpg"),
  playa: require("../../../assets/fondos/playa.jpg"),
  nevado: require("../../../assets/fondos/nevado.jpg"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Fondos y cofres a la venta (spec Parte 10, precios de Oscar del 15 oct):
// fondos = mismo precio que los personajes (una sola vez; el crema es gratis);
// cofres común 80/40 y morado 180/90, se abren enseguida con la pantalla completa.

const INK = "#4A2E1A";

function useCompra() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(id: string, nombre: string, precio: number, currency: Currency, go: () => Promise<void>) {
    const ok = await dialogConfirm({
      title: t("inventario.confirmarTitulo", { nombre }),
      message: t("inventario.confirmarMensaje", { precio, moneda: t(`inventario.${currency}`) }),
      confirmText: t("inventario.comprar"),
      cancelText: t("inventario.cancelar"),
    });
    if (!ok) return;
    setBusy(id);
    try {
      await go();
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    } catch (e) {
      void dialogError(t("common.ups"), e instanceof ApiError && e.status === 409 ? t("inventario.sinSaldo") : t("common.errorReintentar"));
    } finally {
      setBusy(null);
    }
  }
  return { busy, run };
}

export function FondosEnVenta({ renderBuy }: { renderBuy: RenderBuy }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: INVENTORY_KEY, queryFn: fetchInventory });
  const { busy, run } = useCompra();
  const tiene = new Set(data?.fondos.tiene ?? []);
  const fondos = FONDOS.filter((f) => f.html); // el crema es gratis

  const comprar = (f: Fondo, cur: Currency) =>
    run(`${f.id}:${cur}`, t(f.nameKey), data?.fondos.precio[cur] ?? 0, cur, async () => {
      qc.setQueryData(INVENTORY_KEY, await buyFondo(f.id, cur));
      playFx("recibir");
      void dialogExito(t(f.nameKey), t("inventario.comprado"));
    });

  // Carrusel deslizable con el dibujo de cada fondo, su nombre y su tipo (Oscar).
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
      {fondos.map((f) => {
        const mio = tiene.has(f.id);
        return (
          <View key={f.id} style={styles.fondo}>
            <View style={styles.art}>
              <Image source={FONDO_THUMB[f.id]} style={styles.artImg} resizeMode="cover" />
              {mio ? (
                <View style={styles.mioBadge}>
                  <Check size={16} color="#fff" />
                </View>
              ) : null}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {t(f.nameKey)}
            </Text>
            <Text style={styles.tipo}>{t("inventario.tipoFondo")}</Text>
            {mio ? (
              <Text style={styles.tuyo}>{t("inventario.tuyo")}</Text>
            ) : (
              <View style={styles.buysCol}>
                {(["geckcoin", "gcoin"] as const).map((cur) =>
                  renderBuy({
                    key: cur,
                    label: data ? String(data.fondos.precio[cur]) : "—",
                    currency: cur,
                    busy: busy === f.id + ":" + cur,
                    disabled: !data || !!busy || data.balances[cur] < data.fondos.precio[cur],
                    onPress: () => void comprar(f, cur),
                  }),
                )}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

export function CofresEnVenta({ renderBuy }: { renderBuy: RenderBuy }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: INVENTORY_KEY, queryFn: fetchInventory });
  const { busy, run } = useCompra();

  const nombre = (k: ChestKind) => (k === "morado" ? t("inventario.cofreMorado") : t("inventario.cofreComun"));
  const comprar = (k: ChestKind, cur: Currency) =>
    run(`${k}:${cur}`, nombre(k), data?.cofres[k][cur] ?? 0, cur, async () => {
      const r = await buyChest(k, cur);
      qc.setQueryData(INVENTORY_KEY, r.state);
      void qc.invalidateQueries({ queryKey: CHESTS_KEY });
      showChests([{ ...r.chest, source: "tienda" }]);
    });

  // Una tarjeta por cofre, a todo el ancho (antes se desbordaban a la par).
  return (
    <View style={styles.cofres}>
      {(["comun", "morado"] as const).map((k) => (
        <View key={k} style={[styles.cofre, { backgroundColor: CHEST_BG[k] }, k === "morado" && styles.cofreEpico]}>
          <Image source={chestImg} style={styles.chest} resizeMode="contain" />
          <View style={styles.cofreInfo}>
            <Text style={styles.cofreName}>{nombre(k)}</Text>
            <View style={styles.buysRow}>
              {(["geckcoin", "gcoin"] as const).map((cur) => (
                <View key={cur} style={{ flex: 1 }}>
                  {renderBuy({
                    key: cur,
                    label: data ? String(data.cofres[k][cur]) : "—",
                    currency: cur,
                    busy: busy === k + ":" + cur,
                    disabled: !data || !!busy || data.balances[cur] < data.cofres[k][cur],
                    onPress: () => void comprar(k, cur),
                  })}
                </View>
              ))}
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: { gap: 12, paddingVertical: 4, paddingRight: 8 },
  fondo: {
    width: 156,
    backgroundColor: "#FFF6E6",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#C9A27A",
    padding: 8,
    gap: 4,
  },
  art: { width: "100%", aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden" },
  artImg: { width: "100%", height: "100%" },
  mioBadge: { position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: "#2F8F5B", alignItems: "center", justifyContent: "center" },
  name: { fontFamily: brandFonts.h800, fontSize: 14, color: INK },
  tipo: { fontFamily: brandFonts.body500, fontSize: 12, color: "#6B4B33" },
  tuyo: { fontFamily: brandFonts.body700, fontSize: 13, color: "#2F8F5B", paddingVertical: 8, textAlign: "center" },
  buysCol: { gap: 6, marginTop: 4 },
  cofres: { gap: 10 },
  // Ambos con borde de 3 px (el común transparente): así el cofre y los botones quedan alineados.
  cofre: { flexDirection: "row", alignItems: "center", borderRadius: 16, padding: 10, gap: 10, borderWidth: 3, borderColor: "transparent" },
  cofreEpico: { borderWidth: 3, borderColor: "#FFD166" },
  chest: { width: 78, height: 78 },
  cofreInfo: { flex: 1, gap: 8 },
  cofreName: { fontFamily: brandFonts.h800, fontSize: 16, color: "#fff" },
  buysRow: { flexDirection: "row", gap: 8 },
});
