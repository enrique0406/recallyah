// Design tokens de Recallyah para React Native.
//
// Derivados 1:1 de la identidad real de la web (`frontend/src/index.css`, bloque
// `:root` — tema CLARO, que es la identidad del cuerpo de la app). NO se usa la
// piel oscura+dorada de la pantalla de login web (esa era un mundo aparte): la
// app mobile unifica auth con el sistema visual del resto de la app.
//
// Nota RN: los valores numéricos son puntos densidad-independientes (dp), no px;
// ya escalan por densidad de pantalla. No existe rem/vw en RN.

// Paleta cruda (los hex/rgba exactos de la web) ----------------------------
export const palette = {
  white: "#ffffff",
  navy: "#22334a", // --accent / --text
  navyHover: "#1a2738", // --accent-hover
  navySoft: "rgba(34, 51, 74, 0.1)", // --accent-soft
  ink: "#22334a", // --text
  inkSoft: "#5b6472", // --text-2
  inkFaint: "#9aa3b2", // --text-3
  line: "rgba(0, 0, 0, 0.08)", // --border
  surface: "#ffffff", // --surface
  surface2: "#f0f0f0", // --surface-2
  danger: "#ef4444", // --danger
  dangerText: "#b42318", // --danger-text
  dangerSoft: "rgba(239, 68, 68, 0.12)", // --danger-soft
  done: "#22c55e", // --done
  streak: "#f59e42", // --streak
} as const;

// Tokens semánticos (lo que consumen los componentes) ----------------------
export const colors = {
  bg: palette.white, // --frame-bg / --bg
  surface: palette.surface,
  surface2: palette.surface2,
  border: palette.line,
  accent: palette.navy,
  accentHover: palette.navyHover,
  accentSoft: palette.navySoft,
  onAccent: palette.white, // --on-accent
  text: palette.ink,
  textSoft: palette.inkSoft,
  textFaint: palette.inkFaint,
  danger: palette.danger,
  dangerText: palette.dangerText,
  dangerSoft: palette.dangerSoft,
} as const;

// Escala de espaciado (múltiplos de 4, como el grid de la web) --------------
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

// Radios — escala única de la web: 8 / 12 / 16 + pill --------------------
export const radius = {
  sm: 8, // --radius-sm
  md: 12, // --radius
  lg: 16, // --radius-lg
  pill: 999, // --radius-pill
} as const;

// Tipografía — stack del sistema (la web no carga fuente externa) ----------
export const fontSize = {
  brand: 18, // .auth-brand span
  title: 28, // .screen-title
  subtitle: 15,
  label: 14, // .auth-label
  input: 16, // mobile: 16 evita el zoom de iOS al enfocar
  button: 17, // .btn-primary
  tab: 15,
  small: 13,
} as const;

// RN exige literales concretos para fontWeight.
export const fontWeight = {
  medium: "500",
  semibold: "600",
  bold: "700",
  heavy: "800",
} as const;

// Sombra sutil neutra (equivalente a --shadow-1 de la web).
export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
} as const;

export const theme = {
  colors,
  spacing,
  radius,
  fontSize,
  fontWeight,
  shadow,
} as const;
