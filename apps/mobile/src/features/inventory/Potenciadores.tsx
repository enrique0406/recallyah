import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { brandFonts } from "../../theme/fonts";
import { dialogConfirm, dialogError, dialogExito } from "../../shell/dialog";
import { playFx } from "../../lib/sound";
import { CardModal, ModalButton, ModalPill, ModalText, ModalTitle } from "../../shell/CardModal";
import { COINS_KEY } from "../coins/api";
import { PrizeIcon } from "../chests/PrizeRoulette";
import { showPotion } from "./PotionScreen";
import {
  CONSUMABLES,
  INVENTORY_KEY,
  POTION_MULT,
  activatePotion,
  activeMultiplier,
  buyConsumable,
  fetchInventory,
  type ConsumableKind,
  type Currency,
} from "./api";

// Potenciadores de la tienda (spec Parte 10): protector de racha y pociones de
// XP. Cada uno se paga en geckoins O en gcoins (dos botones). Lo comprado va al
// inventario; las pociones se activan con "Usar" (8 h, una a la vez).
// Al activarla se abre la pantalla completa de la poción (PotionScreen).

export type RenderBuy = (p: {
  key: string;
  label: string;
  currency: Currency;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) => ReactNode;

const INK = "#4A2E1A";

export function Potenciadores({ renderBuy }: { renderBuy: RenderBuy }) {
  const { t, i18n } = useTranslation();
  // Ancho de tarjeta proporcional a la pantalla: la siguiente asoma y se nota que se desliza.
  const CARD_W = Math.round(useWindowDimensions().width * 0.68);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: INVENTORY_KEY, queryFn: fetchInventory });
  const [busy, setBusy] = useState<string | null>(null);
  // Modal de poción comprada (Oscar: con diseño, no un aviso plano).
  const [comprada, setComprada] = useState<string | null>(null);
  const fmt = (m: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(m);
  const nombre = (k: string) => (k === "protector" ? t("inventario.protector") : t("inventario.pocion", { m: fmt(POTION_MULT[k] ?? 1) }));

  async function comprar(kind: ConsumableKind, currency: Currency) {
    if (!data) return;
    const precio = data.precios[kind][currency];
    const ok = await dialogConfirm({
      title: t("inventario.confirmarTitulo", { nombre: nombre(kind) }),
      message: t("inventario.confirmarMensaje", { precio, moneda: t(`inventario.${currency}`) }),
      confirmText: t("inventario.comprar"),
      cancelText: t("inventario.cancelar"),
    });
    if (!ok) return;
    setBusy(`${kind}:${currency}`);
    try {
      const s = await buyConsumable(kind, currency);
      qc.setQueryData(INVENTORY_KEY, s);
      void qc.invalidateQueries({ queryKey: COINS_KEY });
      playFx("recibir");
      // Poción: ofrecer usarla ya (Oscar no encontraba dónde usarla).
      if (kind.startsWith("pocion")) {
        setComprada(kind);
      } else {
        void dialogExito(nombre(kind), t("inventario.comprado"));
      }
    } catch (e) {
      void dialogError(t("common.ups"), e instanceof ApiError && e.status === 409 ? t("inventario.sinSaldo") : t("common.errorReintentar"));
    } finally {
      setBusy(null);
    }
  }

  async function usar(kind: string, fresh = data) {
    if (activeMultiplier(fresh) > 1) {
      void dialogError(t("common.ups"), t("inventario.yaActiva"));
      return;
    }
    setBusy(`usar:${kind}`);
    try {
      const s = await activatePotion(kind);
      qc.setQueryData(INVENTORY_KEY, s);
      showPotion(POTION_MULT[kind] ?? 1);
    } catch (e) {
      void dialogError(t("common.ups"), e instanceof ApiError && e.status === 409 ? t("inventario.yaActiva") : t("common.errorReintentar"));
    } finally {
      setBusy(null);
    }
  }

  // Pociones que tiene pero no se venden (la ×3 sale en cofres): también se pueden usar.
  const extras = Object.keys(data?.items ?? {}).filter((k) => k.startsWith("pocion") && !CONSUMABLES.includes(k as ConsumableKind));

  return (
    <View style={styles.wrap}>
      <ActiveBoost boost={data?.boost ?? null} label={(m, tiempo) => t("inventario.activa", { m: fmt(m), tiempo })} />
      {/* Carrusel horizontal (Oscar, 17 oct): antes eran tarjetas apiladas hacia abajo. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_W + 10}
        contentContainerStyle={styles.carousel}
      >
      {CONSUMABLES.map((kind) => {
        const qty = data?.items[kind] ?? 0;
        const precio = data?.precios[kind];
        const esPocion = kind.startsWith("pocion");
        return (
          <View key={kind} style={[styles.card, { width: CARD_W }]}>
            <View style={styles.top}>
              <PrizeIcon prize={{ type: "item", kind, amount: 1 }} size={52} />
              <View style={styles.info}>
                <Text style={styles.name}>{nombre(kind)}</Text>
                <Text style={styles.desc}>
                  {esPocion ? t("inventario.pocionDesc", { m: fmt(POTION_MULT[kind]) }) : t("inventario.protectorDesc")}
                </Text>
                {qty > 0 ? <Text style={styles.qty}>{t("inventario.tiene", { n: qty })}</Text> : null}
              </View>
              {esPocion && qty > 0 ? (
                <Pressable onPress={() => void usar(kind)} disabled={!!busy} style={styles.use} accessibilityRole="button">
                  <Text style={styles.useTxt}>{t("inventario.usar")}</Text>
                </Pressable>
              ) : null}
            </View>
            {/* Oscar: una poción solo se compra si no tiene ya esa misma. */}
            {esPocion && qty > 0 ? (
              <Text style={styles.desc}>{t("inventario.yaTiene")}</Text>
            ) : (
            <View style={styles.buys}>
              {(["geckcoin", "gcoin"] as const).map((cur) => (
                <View key={cur} style={styles.buyCell}>
                  {renderBuy({
                    key: cur,
                    label: precio ? String(precio[cur]) : "—",
                    currency: cur,
                    busy: busy === `${kind}:${cur}`,
                    disabled: !precio || !!busy || (data?.balances[cur] ?? 0) < (precio?.[cur] ?? 0),
                    onPress: () => void comprar(kind, cur),
                  })}
                </View>
              ))}
            </View>
            )}
          </View>
        );
      })}
      </ScrollView>
      {extras.map((kind) => (
        <View key={kind} style={styles.card}>
          <View style={styles.top}>
            <PrizeIcon prize={{ type: "item", kind: kind as ConsumableKind, amount: 1 }} size={52} />
            <View style={styles.info}>
              <Text style={styles.name}>{nombre(kind)}</Text>
              <Text style={styles.qty}>{t("inventario.tiene", { n: data?.items[kind] ?? 0 })}</Text>
            </View>
            <Pressable onPress={() => void usar(kind)} disabled={!!busy} style={styles.use} accessibilityRole="button">
              <Text style={styles.useTxt}>{t("inventario.usar")}</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {comprada ? (
        // Modal de RN: la sección vive dentro del ScrollView de la tienda.
        <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={() => setComprada(null)}>
        <CardModal art={<PrizeIcon prize={{ type: "item", kind: comprada as ConsumableKind, amount: 1 }} size={78} />}>
          <ModalTitle>{t("inventario.compradaTitulo")}</ModalTitle>
          <ModalText>{nombre(comprada)}</ModalText>
          <ModalPill>{t("inventario.compradaMsg", { m: fmt(POTION_MULT[comprada] ?? 1) })}</ModalPill>
          {activeMultiplier(data) <= 1 ? (
            <ModalButton
              label={t("inventario.usarAhora")}
              onPress={() => {
                const k = comprada;
                setComprada(null);
                void usar(k);
              }}
            />
          ) : null}
          <Pressable onPress={() => setComprada(null)} hitSlop={10} style={{ paddingTop: 6 }}>
            <Text style={styles.desc}>{t("inventario.despues")}</Text>
          </Pressable>
        </CardModal>
        </Modal>
      ) : null}
    </View>
  );
}

// "Poción ×2 activa · quedan 5 h 12 min" (se actualiza cada 30 s).
function ActiveBoost({
  boost,
  label,
}: {
  boost: { multiplier: number; endsAt: string } | null;
  label: (m: number, tiempo: string) => string;
}) {
  const qc = useQueryClient();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const left = boost ? Date.parse(boost.endsAt) - now : 0;
  useEffect(() => {
    if (boost && left <= 0) void qc.invalidateQueries({ queryKey: INVENTORY_KEY });
  }, [boost, left, qc]);
  if (!boost || left <= 0) return null;
  const h = Math.floor(left / 3_600_000);
  const m = Math.max(1, Math.round((left % 3_600_000) / 60_000));
  return (
    <View style={styles.active}>
      <Text style={styles.activeTxt}>{label(boost.multiplier, h > 0 ? `${h} h ${m} min` : `${m} min`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  carousel: { gap: 10, paddingRight: 8, paddingVertical: 2 },
  card: {
    backgroundColor: "#FFF6E6",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#C9A27A",
    padding: 12,
    gap: 10,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  info: { flex: 1, gap: 2 },
  name: { fontFamily: brandFonts.h800, fontSize: 16, color: INK },
  desc: { fontFamily: brandFonts.body500, fontSize: 13, color: "#6B4B33" },
  qty: { fontFamily: brandFonts.body700, fontSize: 13, color: "#2F8F5B" },
  use: { backgroundColor: "#7A3FD1", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  useTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: "#fff" },
  buys: { flexDirection: "row", gap: 10 },
  buyCell: { flex: 1 },
  active: { backgroundColor: "#7A3FD1", borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14 },
  activeTxt: { fontFamily: brandFonts.h700, fontSize: 14, color: "#fff", textAlign: "center" },
});
