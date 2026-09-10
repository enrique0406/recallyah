import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, Lock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { SKINS, skinSku } from "../skins/catalog";
import { hueOf } from "../skins/derive";
import { SkinBackground } from "../skins/renderers";
import {
  BASE_COLORS,
  PAID_COLORS,
  SKU_CONFETI,
  SKU_NOCHE,
  SKU_RAYAS,
  SKU_TIERRA,
  catalogColor,
  tagInk,
  type TagColor,
} from "../../theme/theme";
import { hexToRgb } from "../habits/tags";
import { TagTexture } from "../../theme/TagTexture";
import { BottomSheet } from "../../shell/BottomSheet";
import { useStoreCatalog } from "./useStoreCatalog";

// Picker de color/estilo de una etiqueta. Espejo del `ColorPickerModal` web:
// pestañas de diseño que se envuelven (sin scroll horizontal), un evento de
// ejemplo con el estilo puesto, los swatches del diseño, y selección LOCAL que
// solo se confirma con "Aplicar" (así probar colores no repinta la app ni cierra
// el sheet a cada toque). Un paquete no comprado muestra candado → tienda.

interface Diseno {
  key: string;
  labelKey: string;
  sku?: string;
  colors: readonly TagColor[];
}
const DISENOS: Diseno[] = [
  { key: "base", labelKey: "store.disenos.basicos", colors: BASE_COLORS },
  { key: SKU_CONFETI, labelKey: "store.disenos.confeti", sku: SKU_CONFETI, colors: PAID_COLORS.filter((c) => c.sku === SKU_CONFETI) },
  { key: SKU_TIERRA, labelKey: "store.disenos.tierra", sku: SKU_TIERRA, colors: PAID_COLORS.filter((c) => c.sku === SKU_TIERRA) },
  { key: SKU_NOCHE, labelKey: "store.disenos.noche", sku: SKU_NOCHE, colors: PAID_COLORS.filter((c) => c.sku === SKU_NOCHE) },
  { key: SKU_RAYAS, labelKey: "store.disenos.rayas", sku: SKU_RAYAS, colors: PAID_COLORS.filter((c) => c.sku === SKU_RAYAS) },
];

// Evento de ejemplo: réplica chica de la tarjeta real (color + textura + chip).
function ExampleEvent({ hex, tagName, t }: { hex: string; tagName: string; t: Theme }) {
  const { t: tr } = useTranslation();
  const rgb = hexToRgb(hex);
  const ink = tagInk(rgb);
  const s = makeStyles(t);
  return (
    <View style={[s.example, { backgroundColor: hex }]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: t.radius.md, overflow: "hidden" }]} pointerEvents="none">
        <TagTexture hex={hex} rgb={rgb} />
      </View>
      <View style={[s.exampleCheck, { borderColor: ink }]} />
      <View style={{ flex: 1 }}>
        <Text style={[s.exampleTitle, { color: ink }]}>{tr("store.eventPreview.tituloDemo")}</Text>
        <View style={[s.exampleChip, { backgroundColor: hex }]}>
          <Text style={[s.exampleChipText, { color: ink }]}>#{tagName || tr("store.stylePicker.etiquetaGenerica")}</Text>
        </View>
      </View>
    </View>
  );
}

function Inner({
  tag,
  tags,
  onApply,
  onEquipSkin,
  onClose,
  onGoStore,
}: {
  tag: Tag;
  tags: Tag[];
  onApply: (color: string) => void;
  onEquipSkin: (skinId: string | null) => void;
  onClose: () => void;
  onGoStore: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const s = useMemo(() => makeStyles(t), [t]);
  const { ownedSkus } = useStoreCatalog();
  // El skin equipado vive en el tag (backend). Equipar = mutación (onEquipSkin).
  const equippedSkin = tag.skinId ?? null;

  const current = tag.color;
  const [sel, setSel] = useState<string>(current);
  const [activo, setActivo] = useState<string>(
    () => DISENOS.find((d) => d.colors.some((c) => c.value === current))?.key ?? "base",
  );

  const owned = (d: Diseno) => !d.sku || ownedSkus.includes(d.sku);
  const disenoActivo = DISENOS.find((d) => d.key === activo) ?? DISENOS[0];
  const takenColors = new Set(tags.filter((tg) => tg.id !== tag.id).map((tg) => tg.color));
  const cambio = sel !== current;
  const nombreSel = catalogColor(sel)?.name;

  const [ejemplo, ...resto] = disenoActivo.colors;
  const puedeUsar = owned(disenoActivo);

  return (
    <View style={{ gap: 12 }}>
      <Text style={s.title}>{tr("store.stylePicker.estiloDe", { name: tag.name })}</Text>

      {/* Skin del evento/cuadro. Se equipa al toque (persistido en el backend).
          La miniatura usa el color elegido como matiz base (los tintables rotan).
          Los no comprados van con candado → tienda. */}
      <Text style={s.section}>{tr("store.stylePicker.skinDelEvento")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.skinRow}>
        <Pressable style={[s.skinThumb, { backgroundColor: sel }, !equippedSkin && s.skinThumbOn]} onPress={() => onEquipSkin(null)}>
          <Text style={[s.skinThumbLabel, { color: tagInk(hexToRgb(sel)) }]}>{tr("store.stylePicker.sinSkin")}</Text>
        </Pressable>
        {SKINS.map((sk) => {
          const owned = ownedSkus.includes(skinSku(sk.id));
          return (
            <Pressable
              key={sk.id}
              style={[s.skinThumb, equippedSkin === sk.id && s.skinThumbOn]}
              onPress={() => (owned ? onEquipSkin(sk.id) : onGoStore())}
            >
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <SkinBackground skin={sk} hue={hueOf(sel)} w={72} h={48} animate={false} />
              </View>
              {!owned ? (
                <View style={s.skinLock}>
                  <Lock size={13} color="#fff" />
                </View>
              ) : equippedSkin === sk.id ? (
                <View style={s.skinCheck}>
                  <Check size={13} color="#fff" />
                </View>
              ) : null}
              <Text style={s.skinThumbName} numberOfLines={1}>
                {tr(sk.name)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Pestañas de diseño: fila con wrap (nunca scroll horizontal). */}
      <View style={s.tabs}>
        {DISENOS.map((d) => {
          const on = d.key === activo;
          return (
            <Pressable key={d.key} style={[s.tab, on && s.tabOn]} onPress={() => setActivo(d.key)}>
              <Text style={[s.tabText, on && s.tabTextOn]}>{tr(d.labelKey)}</Text>
              {!owned(d) ? <Lock size={11} color={on ? t.colors.onAccent : t.colors.textFaint} /> : null}
            </Pressable>
          );
        })}
      </View>

      {/* Ejemplo del diseño (con el primer color). */}
      {ejemplo ? <ExampleEvent hex={ejemplo.value} tagName={tag.name} t={t} /> : null}

      {puedeUsar ? (
        <View style={s.swatches}>
          {[ejemplo, ...resto].filter(Boolean).map((c) => {
            const tomado = takenColors.has(c.value) && c.value !== current;
            const on = sel === c.value;
            return (
              <Pressable
                key={c.value}
                style={[s.swatch, { backgroundColor: c.value }, on && s.swatchOn, tomado && s.swatchTaken]}
                onPress={() => !tomado && setSel(c.value)}
                disabled={tomado}
              >
                <View style={[StyleSheet.absoluteFill, { borderRadius: 999, overflow: "hidden" }]} pointerEvents="none">
                  <TagTexture hex={c.value} rgb={c.rgb} />
                </View>
                {on ? <Check size={16} color={tagInk(c.rgb)} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Pressable style={s.getBtn} onPress={onGoStore}>
          <Lock size={15} color={t.colors.onAccent} />
          <Text style={s.getBtnText}>{tr("store.stylePicker.conseguirEnTienda")}</Text>
        </Pressable>
      )}

      <View style={s.foot}>
        <Text style={s.hint}>
          {cambio
            ? tr("store.stylePicker.elegido", { name: nombreSel ?? sel })
            : tr("store.stylePicker.elegirYAplicar")}
        </Text>
        <View style={s.footActions}>
          <Pressable style={s.cancel} onPress={onClose}>
            <Text style={s.cancelText}>{tr("common.cancelar")}</Text>
          </Pressable>
          <Pressable
            style={[s.apply, !cambio && s.applyOff]}
            onPress={() => cambio && onApply(sel)}
            disabled={!cambio}
          >
            <Text style={s.applyText}>{tr("store.stylePicker.aplicar")}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function StylePickerSheet({
  tag,
  tags,
  onApply,
  onEquipSkin,
  onClose,
  onGoStore,
  embedded,
}: {
  tag: Tag | null;
  tags: Tag[];
  onApply: (color: string) => void;
  onEquipSkin: (skinId: string | null) => void;
  onClose: () => void;
  onGoStore: () => void;
  /** Sin Modal propio: se pinta dentro de otra hoja (evita Modal anidado). */
  embedded?: boolean;
}) {
  const body = tag ? (
    <Inner
      key={tag.id}
      tag={tag}
      tags={tags}
      onApply={onApply}
      onEquipSkin={onEquipSkin}
      onClose={onClose}
      onGoStore={onGoStore}
    />
  ) : null;
  if (embedded) return body;
  return (
    <BottomSheet visible={!!tag} onClose={onClose}>
      {body}
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    title: { fontSize: 18, fontFamily: brandFonts.h800, color: t.colors.text },
    section: { fontSize: 12, fontFamily: brandFonts.h700, color: t.colors.textFaint, textTransform: "uppercase", letterSpacing: 0.5 },

    skinRow: { gap: 8, paddingVertical: 2, paddingRight: 4 },
    skinThumb: {
      width: 72,
      height: 48,
      borderRadius: 10,
      overflow: "hidden",
      borderWidth: 2,
      borderColor: "transparent",
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    skinThumbOn: { borderColor: t.colors.accent },
    skinThumbLabel: { fontSize: 11, fontFamily: brandFonts.h700 },
    skinThumbName: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      fontSize: 9,
      fontFamily: brandFonts.h700,
      color: "#fff",
      textAlign: "center",
      backgroundColor: "rgba(0,0,0,0.4)",
      paddingVertical: 1,
    },
    skinCheck: {
      position: "absolute",
      top: 3,
      right: 3,
      width: 18,
      height: 18,
      borderRadius: 999,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    skinLock: {
      position: "absolute",
      top: 3,
      right: 3,
      width: 18,
      height: 18,
      borderRadius: 999,
      backgroundColor: "rgba(0,0,0,0.55)",
      alignItems: "center",
      justifyContent: "center",
    },

    tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface2,
    },
    tabOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    tabText: { fontSize: 13, fontFamily: brandFonts.h700, color: t.colors.textSoft, paddingHorizontal: 4 },
    tabTextOn: { color: t.colors.onAccent },

    example: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      borderRadius: t.radius.md,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    exampleCheck: { width: 26, height: 26, borderRadius: 999, borderWidth: 2.5 },
    exampleTitle: { fontSize: t.fontSize.card, fontFamily: brandFonts.h700 },
    exampleChip: {
      alignSelf: "flex-start",
      marginTop: 5,
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: t.radius.pill,
    },
    exampleChipText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.h700 },

    swatches: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    swatch: {
      width: 40,
      height: 40,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
    },
    swatchOn: { borderColor: t.colors.text },
    swatchTaken: { opacity: 0.35 },

    getBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accent,
    },
    getBtnText: { color: t.colors.onAccent, fontFamily: brandFonts.h700, fontSize: 14 },

    foot: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      flexWrap: "wrap",
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      paddingTop: 10,
      marginTop: 2,
    },
    hint: { fontSize: 12, fontFamily: brandFonts.body, color: t.colors.textSoft, flexShrink: 1 },
    footActions: { flexDirection: "row", gap: 8, marginLeft: "auto" },
    cancel: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: t.radius.md, backgroundColor: t.colors.surface2 },
    cancelText: { color: t.colors.textSoft, fontFamily: brandFonts.h700, fontSize: 14 },
    apply: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: t.radius.md, backgroundColor: t.colors.accent },
    applyOff: { opacity: 0.4 },
    applyText: { color: t.colors.onAccent, fontFamily: brandFonts.h700, fontSize: 14 },
  });
