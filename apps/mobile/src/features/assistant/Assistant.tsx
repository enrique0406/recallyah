import { useMemo, useState } from "react";
import { Image, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, type Theme } from "../../theme/useTheme";
import { useRoutines } from "../routines/useRoutines";
import { AssistantSheet } from "./AssistantSheet";

// El swirl verde de marca (mismo asset que el web: public/chatbot-icon.png).
const ICON = require("../../../assets/chatbot-icon.png");

// Asistente IA global: botón circular fijo ARRIBA A LA DERECHA (como el
// `.chat-trigger` del web) + la hoja. Se monta una vez en el layout de tabs, así
// aparece en todas las pantallas. Lee tags/orden del snapshot por su cuenta.
export function Assistant() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const { active, tags } = useRoutines();

  return (
    <>
      <Pressable
        style={[styles.trigger, { top: insets.top + 12 }]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Crear por voz o texto"
      >
        <Image source={ICON} style={styles.icon} resizeMode="cover" />
      </Pressable>

      <AssistantSheet
        visible={open}
        onClose={() => setOpen(false)}
        nextOrder={active.length}
        existingTags={tags.map((tg) => tg.name)}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    trigger: {
      position: "absolute",
      right: 14,
      width: 42,
      height: 42,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: "hidden",
      zIndex: 35,
      ...t.shadow.card,
      elevation: 8,
    },
    icon: { width: "100%", height: "100%" },
  });
