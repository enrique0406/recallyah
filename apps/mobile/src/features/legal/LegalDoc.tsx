import { Fragment, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
// El texto vive en @recallyah/core (packages/core/src/legal.ts), compartido con el web:
// una sola fuente, dos renderers. Acá sólo se pinta.
import { getLegalDocs, type Bloque, type Lang } from "@recallyah/core";

export type DocId = "privacidad" | "terminos" | "reembolsos";

// El idioma de la app usa "pt-BR" (i18next); el texto legal compartido con la web
// usa "pt" (sin variante regional, no hay otra traducción de portugués). Los demás
// códigos coinciden.
function toLegalLang(appLang: string): Lang {
  if (appLang === "pt-BR") return "pt";
  if (appLang === "es" || appLang === "en" || appLang === "fr" || appLang === "de") return appLang;
  return "es";
}

// Negrita inline: **así**. Un parser de dos líneas evita meter una librería de
// markdown entera para el único formato que usa el texto legal.
function RichText({ texto, style, bold }: { texto: string; style: object; bold: object }) {
  const partes = texto.split("**");
  return (
    <Text style={style}>
      {partes.map((p, i) => (
        <Fragment key={i}>{i % 2 === 1 ? <Text style={bold}>{p}</Text> : p}</Fragment>
      ))}
    </Text>
  );
}

/**
 * Documento legal renderizado DENTRO de la app.
 *
 * Se usa en dos modos:
 *  · como pantalla (Ajustes → Legal), con su barra y botón de volver;
 *  · embebido dentro de una hoja (consentimiento de IA, Pro). Ese caso NO puede
 *    ser una ruta: las hojas son un Modal de RN, y una pantalla empujada por el
 *    router quedaría DEBAJO del modal. Embebido, la hoja sigue abierta y el flujo
 *    (aceptar/rechazar, comprar) sigue esperando al usuario cuando vuelve.
 */
export function LegalDoc({
  doc,
  onBack,
  embedded,
}: {
  doc: DocId;
  onBack: () => void;
  embedded?: boolean;
}) {
  const t = useTheme();
  const { t: tr, i18n } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { height } = useWindowDimensions();
  const { titulo, bloques } = getLegalDocs(toLegalLang(i18n.language))[doc];

  // Embebido en una hoja, el alto NO puede salir de `flex: 1`: la hoja crece con su
  // contenido, así que no hay un alto del padre del que sacar la fracción y el
  // ScrollView colapsaba a 0 — la política se "abría" vacía. Acá el scroll se acota
  // a una fracción de la PANTALLA, que sí es un número real.
  const bodyStyle = embedded ? { maxHeight: height * 0.6 } : styles.body;

  return (
    <View style={embedded ? undefined : styles.screen}>
      <View style={styles.bar}>
        <Pressable onPress={onBack} hitSlop={10} accessibilityLabel={tr("common.volver")} accessibilityRole="button">
          <ChevronLeft size={24} color={t.colors.textSoft} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {titulo}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={bodyStyle}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={true}
      >
        {bloques.map((b: Bloque, i) => {
          if (b.tipo === "h") {
            return (
              <Text key={i} style={styles.h}>
                {b.texto}
              </Text>
            );
          }
          if (b.tipo === "meta") {
            return (
              <Text key={i} style={styles.meta}>
                {b.texto}
              </Text>
            );
          }
          if (b.tipo === "li") {
            return (
              <View key={i} style={styles.liRow}>
                <Text style={styles.bullet}>•</Text>
                <RichText texto={b.texto} style={styles.p} bold={styles.bold} />
              </View>
            );
          }
          return <RichText key={i} texto={b.texto} style={styles.p} bold={styles.bold} />;
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg, paddingHorizontal: t.spacing.lg },
    bar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: t.spacing.md,
    },
    title: { flex: 1, textAlign: "center", fontSize: 16, fontFamily: brandFonts.h800, color: t.colors.text },
    body: { flex: 1 },
    content: { paddingBottom: t.spacing.xxl, gap: 10 },
    h: {
      fontSize: 15,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      marginTop: t.spacing.md,
    },
    p: {
      flex: 1,
      fontSize: 14,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      lineHeight: 21,
    },
    bold: { fontFamily: brandFonts.body700, color: t.colors.text },
    liRow: { flexDirection: "row", gap: 8, paddingRight: 4 },
    bullet: { fontSize: 14, color: t.colors.accentText, lineHeight: 21 },
    meta: {
      fontSize: 12,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 4,
    },
  });
