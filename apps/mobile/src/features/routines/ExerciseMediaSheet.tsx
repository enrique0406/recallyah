import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Expand, ImageOff, Play } from "lucide-react-native";
import type { RoutineStep } from "@recallyah/schemas";
import { BottomSheet } from "../../shell/BottomSheet";
import { showMiniToast } from "../../shell/MiniToast";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { ExerciseImageViewer } from "./ExerciseImageViewer";
import { openExternal, safeHttpUrl, youtubeThumb } from "./mediaLinks";
import { stepSummary } from "./stepFormat";

// "Cómo se hace" un ejercicio (modal 1 de 2 de la v2): hoja que sube desde abajo con
// la imagen o GIF del ejercicio (viene por link del gimnasio), el botón para ver el
// video en YouTube, el resumen (3 × 12 · descanso 60 s) y la nota del entrenador.
// Estados cuidados: cargando, link caído / sin conexión, y ejercicio sin imagen.
export function ExerciseMediaSheet({ step, onClose }: { step: RoutineStep | null; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  // Proporción real de la imagen (ancho / alto): el marco se ajusta a ella, sin barras vacías.
  const [ratio, setRatio] = useState<number | null>(null);

  const image = safeHttpUrl(step?.mediaUrl);
  const video = safeHttpUrl(step?.youtubeUrl);
  const poster = image ?? youtubeThumb(step?.youtubeUrl);

  // Cada ejercicio que se abre arranca "limpio" (si no, el error del anterior se quedaba).
  useEffect(() => {
    setLoading(true);
    setFailed(false);
    setFull(false);
    setRatio(null);
  }, [step?.id]);

  const watch = async () => {
    const ok = await openExternal(video);
    if (!ok) showMiniToast(tr("rutina.media.videoError"));
  };

  const summary = step ? stepSummary(step) : "";

  return (
    <>
      <BottomSheet visible={!!step} onClose={onClose}>
        {step ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{step.text}</Text>
            {summary ? <Text style={styles.summary}>{summary}</Text> : null}

            <View style={[styles.frame, { aspectRatio: clampRatio(ratio) }]}>
              {poster && !failed ? (
                <Pressable
                  style={StyleSheet.absoluteFill}
                  onPress={() => image && setFull(true)}
                  disabled={!image}
                  accessibilityLabel={tr("rutina.media.ampliar")}
                >
                  <Image
                    source={{ uri: poster }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="contain"
                    onLoad={(e) => {
                      const { width, height } = e.nativeEvent.source;
                      if (width > 0 && height > 0) setRatio(width / height);
                    }}
                    onLoadStart={() => setLoading(true)}
                    onLoadEnd={() => setLoading(false)}
                    onError={() => setFailed(true)}
                  />
                  {image && !loading ? (
                    <View style={styles.expand}>
                      <Expand size={16} color="#fff" />
                    </View>
                  ) : null}
                </Pressable>
              ) : (
                <View style={styles.empty}>
                  <ImageOff size={28} color={t.colors.textFaint} />
                  <Text style={styles.emptyText}>{failed ? tr("rutina.media.imagenError") : tr("rutina.media.sinImagen")}</Text>
                </View>
              )}
              {loading && poster && !failed ? <ActivityIndicator style={StyleSheet.absoluteFill} color={t.colors.accent} /> : null}
            </View>

            {video ? (
              <Pressable style={styles.videoBtn} onPress={() => void watch()} accessibilityRole="button" accessibilityLabel={tr("rutina.media.verVideo")}>
                <Play size={18} color={t.colors.onAccent} fill={t.colors.onAccent} />
                <Text style={styles.videoText}>{tr("rutina.media.verVideo")}</Text>
              </Pressable>
            ) : null}

            {step.note ? (
              <View style={styles.noteBox}>
                <Text style={styles.noteLbl}>{tr("rutina.media.notaEntrenador")}</Text>
                <Text style={styles.noteText}>{step.note}</Text>
              </View>
            ) : null}
          </ScrollView>
        ) : null}
      </BottomSheet>
      <ExerciseImageViewer uri={full ? image : null} title={step?.text ?? ""} onClose={() => setFull(false)} />
    </>
  );
}

// Muy alta o muy ancha no cabe bien en la hoja: se limita (la imagen sigue entera, con contain).
const clampRatio = (r: number | null) => (r ? Math.min(2, Math.max(0.75, r)) : 4 / 3);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // La hoja base deja el ScrollView en alto 0 si no tiene tope: todas las hojas de la app le fijan maxHeight.
    scroll: { maxHeight: 600 },
    body: { paddingTop: t.spacing.xs, paddingBottom: t.spacing.md, gap: t.spacing.md },
    title: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text },
    summary: { fontFamily: brandFonts.body600, fontSize: 14, color: t.colors.textSoft, marginTop: -6 },
    frame: {
      width: "100%",
      borderRadius: t.radius.md,
      overflow: "hidden",
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    expand: {
      position: "absolute",
      right: 10,
      bottom: 10,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    empty: { alignItems: "center", gap: 8, paddingHorizontal: 24 },
    emptyText: { fontFamily: brandFonts.body600, fontSize: 13, color: t.colors.textFaint, textAlign: "center" },
    videoBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 48,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
    },
    videoText: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.onAccent },
    noteBox: { gap: 4, padding: t.spacing.md, borderRadius: t.radius.md, backgroundColor: t.colors.surface2 },
    noteLbl: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textFaint, textTransform: "uppercase", letterSpacing: 0.4 },
    noteText: { fontFamily: brandFonts.body600, fontSize: 14, color: t.colors.text },
  });
