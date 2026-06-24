import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";
import { colors, fontSize, fontWeight, radius, shadow, spacing } from "../theme/tokens";

type Variant = "primary" | "ghost";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  variant?: Variant;
  loading?: boolean;
}

// Botón base con el look de la web (.btn-primary / .btn-ghost). Primary = relleno
// de acento sobre texto claro; ghost = superficie neutra para acciones secundarias.
export function Button({
  title,
  variant = "primary",
  loading = false,
  disabled,
  ...rest
}: ButtonProps) {
  const isPrimary = variant === "primary";
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.ghost,
        pressed && !isDisabled && (isPrimary ? styles.primaryPressed : styles.ghostPressed),
        isDisabled && styles.disabled,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? colors.onAccent : colors.textSoft} />
      ) : (
        <Text style={[styles.label, isPrimary ? styles.labelPrimary : styles.labelGhost]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    backgroundColor: colors.accent,
    ...shadow.card,
  },
  primaryPressed: {
    backgroundColor: colors.accentHover,
  },
  ghost: {
    backgroundColor: colors.surface2,
  },
  ghostPressed: {
    backgroundColor: colors.accentSoft,
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontSize: fontSize.button,
    fontWeight: fontWeight.bold,
  },
  labelPrimary: {
    color: colors.onAccent,
  },
  labelGhost: {
    color: colors.textSoft,
  },
});
