import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

// Visor de la imagen de un ejercicio a pantalla completa (modal 2 de 2 de la v2).
// Toque en cualquier lado = cerrar. La imagen se ajusta sin recortarse (contain);
// los GIF se animan solos. Estados: cargando y error (link caído / sin conexión).
export function ExerciseImageViewer({ uri, title, onClose }: { uri: string | null; title: string; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  return (
    <Modal visible={!!uri} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={tr("rutina.media.cerrar")}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.closeBtn}>
            <X size={20} color="#fff" />
          </View>
        </View>

        {uri && !failed ? (
          <Image
            source={{ uri }}
            style={styles.image}
            resizeMode="contain"
            onLoadStart={() => {
              setLoading(true);
              setFailed(false);
            }}
            onLoadEnd={() => setLoading(false)}
            onError={() => setFailed(true)}
            accessibilityLabel={title}
          />
        ) : null}
        {loading && !failed ? <ActivityIndicator style={StyleSheet.absoluteFill} color="#fff" /> : null}
        {failed ? <Text style={styles.error}>{tr("rutina.media.imagenError")}</Text> : null}
      </Pressable>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
    top: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: t.spacing.lg,
      paddingBottom: 8,
      zIndex: 2,
    },
    title: { flex: 1, fontFamily: brandFonts.h800, fontSize: 16, color: "#fff", marginRight: 12 },
    closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)" },
    image: { width: "100%", height: "78%" },
    error: { fontFamily: brandFonts.body600, fontSize: 14, color: "rgba(255,255,255,0.8)", textAlign: "center", paddingHorizontal: 32 },
  });
