import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brand } from "../theme/theme";
import { brandFonts } from "../theme/fonts";
import { playTap } from "../lib/sound";

type Variant = "primary" | "ghost" | "danger";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  variant?: Variant;
  loading?: boolean;
}

// Botón base con el look de la web (.btn-primary / .btn-ghost). Primary = relleno
// de acento sobre texto claro; ghost = superficie neutra para acciones secundarias;
// danger = relleno coral para lo que destruye datos (borrar, eliminar cuenta).
export function Button({
  title,
  variant = "primary",
  loading = false,
  disabled,
  onPress,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const isDisabled = disabled || loading;

  const fondo = variant === "primary" ? styles.primary : variant === "danger" ? styles.danger : styles.ghost;
  const presionado =
    variant === "primary"
      ? styles.primaryPressed
      : variant === "danger"
        ? styles.dangerPressed
        : styles.ghostPressed;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      {...rest}
      onPress={(e) => {
        if (!isDisabled) playTap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        fondo,
        pressed && !isDisabled && presionado,
        isDisabled && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === "primary"
              ? t.colors.onAccent
              : variant === "danger"
                ? "#ffffff"
                : t.colors.textSoft
          }
        />
      ) : (
        <Text
          style={[
            styles.label,
            variant === "primary"
              ? styles.labelPrimary
              : variant === "danger"
                ? styles.labelDanger
                : styles.labelGhost,
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      height: 52,
      borderRadius: t.radius.lg,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    // Sticker del login: relleno dorado + "labio" doradoDeep abajo (profundidad
    // 3D). Al presionar baja 2px y el labio se afina → se siente físico.
    primary: {
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
    },
    primaryPressed: {
      transform: [{ translateY: 2 }],
      borderBottomWidth: 2,
    },
    // Mismo sticker que el primario pero en el coral de marca. El labio usa
    // coralDeep fijo (y no `dangerText`, que en oscuro es el mismo coral y
    // dejaría el botón plano).
    danger: {
      backgroundColor: t.colors.danger,
      borderBottomWidth: 4,
      borderBottomColor: brand.coralDeep,
    },
    dangerPressed: {
      transform: [{ translateY: 2 }],
      borderBottomWidth: 2,
    },
    ghost: {
      backgroundColor: t.colors.surface2,
    },
    ghostPressed: {
      backgroundColor: t.colors.accentSoft,
    },
    disabled: {
      opacity: 0.45,
    },
    label: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
    },
    labelPrimary: {
      color: t.colors.onAccent,
    },
    labelDanger: {
      color: "#ffffff",
    },
    labelGhost: {
      color: t.colors.textSoft,
    },
  });
