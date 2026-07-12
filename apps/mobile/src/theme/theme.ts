// =============================================================================
// Recallyah — Theme (light + dark) para React Native / Expo.
//
// Archivo STANDALONE: no importa nada de la web ni de otros paquetes. Derivado
// 1:1 de la identidad visual de la web (`frontend/src/index.css`) y del
// inventario en `DESIGN-TOKENS.md` (raíz del monorepo).
//
// Uso típico:
//
//   import { useColorScheme } from "react-native";
//   import { makeTheme } from "@/src/theme/theme";
//   const t = makeTheme(useColorScheme());        // "light" | "dark" | null
//   <View style={{ backgroundColor: t.colors.surface, borderColor: t.colors.border }} />
//
// Notas RN:
//  - Los números son puntos densidad-independientes (dp), no px. Ya escalan por
//    densidad; no existe rem/vw. Los valores de la web en px se mapean a dp 1:1.
//  - `fontWeight` debe ser un string literal ("600", "700", …).
//  - Las sombras se dan en formato RN (shadow* de iOS + elevation de Android);
//    NO es el string CSS `box-shadow`.
//  - RN no soporta gradientes nativos: el botón primario de la web usa un
//    gradiente navy→navyHover. Con `expo-linear-gradient` usá
//    [colors.accent, colors.accentHover] a 145°; si no, usá `colors.accent` liso.
// =============================================================================

// -----------------------------------------------------------------------------
// 1. COLORES — dependientes del esquema (light / dark)
// -----------------------------------------------------------------------------
// Cada token existe en ambos esquemas. Elegí el set con `makeTheme(scheme)`.

export interface ThemeColors {
  // -- Superficies / fondo --
  /** Fondo de la pantalla y del shell. --bg */
  bg: string;
  /** Fondo plano del body (== bg en esta app). --frame-bg */
  frameBg: string;
  /** Fondo de tarjetas, sheets, inputs. --surface */
  surface: string;
  /** Fondo de modales/bottom-sheets. En claro, un beige distinto (más cálido). */
  surfaceModal: string;
  /** Relleno neutro: chips off, tracks, píldoras, avatar, track del anillo. --surface-2 */
  surface2: string;
  /** Borde hairline de TODO (cards, inputs, chips). --border / --line */
  border: string;
  /** "Labio" inferior de cards (piel sticker): borde de fondo más marcado. */
  cardLip: string;
  /** Fondo translúcido de la tab bar (usar con blur). --tabbar-bg */
  tabbarBg: string;

  // -- Texto --
  /** Texto principal. --text / --ink */
  text: string;
  /** Texto secundario / labels. --text-2 / --ink-soft */
  textSoft: string;
  /** Placeholder / texto tenue / metadatos. --text-3 / --ink-faint */
  textFaint: string;

  // -- Acento (marca) --
  /** Color primario: botones, check marcado, anillo, FAB, tab activa. --accent */
  accent: string;
  /** Extremo oscuro del gradiente de botones/FAB. --accent-hover */
  accentHover: string;
  /** "Labio" 3D del acento (piel sticker): borde inferior de botones/pills/FAB. */
  accentDeep: string;
  /** Tinte del acento: chips activos, "hoy" en calendario, tab activa (tablet). --accent-soft */
  accentSoft: string;
  /** Texto/íconos en color de acento sobre fondo claro. --accent-text */
  accentText: string;
  /** Texto/íconos sobre relleno de acento sólido. --on-accent */
  onAccent: string;

  // -- Controles de toggle (negro neutro, decoupled del acento a propósito) --
  /** Estado ON de chips (Sin hora/Mañana…) y del switch. --control-on */
  controlOn: string;
  /** Texto/knob sobre el control activo. --control-on-ink */
  controlOnInk: string;

  // -- Estado: RACHA / fuego (naranja) --
  /** Fuego, racha, "río de fuego" del calendario. --streak / --flame */
  streak: string;
  /** Fondo suave (pill de racha en la zona de mascota). --streak-soft */
  streakSoft: string;
  /** Texto de racha sobre fondo suave. --streak-text */
  streakText: string;

  // -- Estado: HECHO / completado (verde) --
  /** Completado, swipe-to-done, celda de heatmap llena. --done / --good */
  done: string;
  /** Fondo suave de "hecho". --done-soft */
  doneSoft: string;
  /** Texto de "hecho". --done-text */
  doneText: string;

  // -- Estado: PELIGRO / borrar (rojo) --
  /** Borrar, swipe-to-delete, errores. --danger */
  danger: string;
  /** Fondo suave de error (toast, chat error). --danger-soft */
  dangerSoft: string;
  /** Texto de error. --danger-text */
  dangerText: string;
}

const lightColors: ThemeColors = {
  // Modo claro en tonos BEIGE (piel crema del login): el fondo es cálido y las
  // cards/sheets/modales un beige más claro que levanta del fondo.
  bg: "#faf0dd",
  frameBg: "#faf0dd",
  surface: "#fffbf3",
  surfaceModal: "#f6e6c8",
  surface2: "#efe3cf",
  border: "rgba(42, 18, 32, 0.10)",
  cardLip: "rgba(42, 18, 32, 0.15)",
  tabbarBg: "rgba(255, 248, 238, 0.92)",

  text: "#2a1220",
  textSoft: "#6b5563",
  textFaint: "#a08d97",

  accent: "#22334a",
  accentHover: "#1a2738",
  accentDeep: "#131d2b",
  accentSoft: "rgba(34, 51, 74, 0.1)",
  accentText: "#22334a",
  onAccent: "#ffffff",

  controlOn: "#1d1d1f",
  controlOnInk: "#ffffff",

  streak: "#f59e42",
  streakSoft: "rgba(245, 158, 66, 0.16)",
  streakText: "#b4670f",

  done: "#22c55e",
  doneSoft: "rgba(34, 197, 94, 0.16)",
  doneText: "#15803d",

  // Peligro/errores rutean al CORAL de marca (piel del login) en vez de un rojo
  // genérico, para unificar la identidad. coralDeep como texto sobre claro.
  danger: "#ef5a78",
  dangerSoft: "rgba(239, 90, 120, 0.12)",
  dangerText: "#8e2f4b",
};

const darkColors: ThemeColors = {
  bg: "#18191c",
  frameBg: "#18191c",
  surface: "#232323",
  surfaceModal: "#232323",
  surface2: "#23272f",
  border: "#444444",
  cardLip: "rgba(0, 0, 0, 0.45)",
  tabbarBg: "rgba(35, 35, 35, 0.9)",

  text: "#ffffff",
  textSoft: "#b9c0cc",
  textFaint: "#888c94",

  // El relleno del acento sigue siendo el navy; solo el TEXTO del acento se
  // aclara para contrastar sobre fondos oscuros (igual que la web en dark).
  accent: "#22334a",
  accentHover: "#1a2738",
  accentDeep: "#131d2b",
  accentSoft: "rgba(160, 178, 204, 0.16)",
  accentText: "#cdd6e6",
  onAccent: "#ffffff",

  controlOn: "#303035",
  controlOnInk: "#ffffff",

  streak: "#f59e42",
  streakSoft: "rgba(245, 158, 66, 0.2)",
  streakText: "#f59e42",

  done: "#22c55e",
  doneSoft: "rgba(34, 197, 94, 0.2)",
  doneText: "#5fd3a3",

  // Coral de marca; el texto usa el coral claro (coralDeep no contrasta en dark).
  danger: "#ef5a78",
  dangerSoft: "rgba(239, 90, 120, 0.20)",
  dangerText: "#ef5a78",
};

// -----------------------------------------------------------------------------
// 2. HEATMAP — escala neutro → verde "done" (dependiente del esquema)
// -----------------------------------------------------------------------------
// Índice 0 = vacío, 3 = máximo. Para el mini-heat de hábitos y el heatmap grande.
export interface HeatScale {
  /** Celda vacía. --heat-0 */
  0: string;
  /** --heat-1 */
  1: string;
  /** --heat-2 */
  2: string;
  /** Máximo (== done). --heat-3 */
  3: string;
}

const lightHeat: HeatScale = {
  0: "#edecea",
  1: "#bfe6c9",
  2: "#74d495",
  3: "#22c55e",
};

const darkHeat: HeatScale = {
  0: "#2a2d33",
  1: "#1c4630",
  2: "#1f8a45",
  3: "#22c55e",
};

// -----------------------------------------------------------------------------
// 3. SOMBRAS — formato RN (iOS shadow* + Android elevation), por esquema
// -----------------------------------------------------------------------------
// Equivalencia con la web:
//   card  ≈ --shadow-1 (tarjetas en reposo, toasts, chips)
//   raised≈ --shadow-2 (botón primario, FAB, hover de cards)
//   pop   ≈ --shadow-pop (tab bar, sheets, modales — elementos flotantes)
export interface ShadowStyle {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export interface ThemeShadows {
  card: ShadowStyle;
  raised: ShadowStyle;
  pop: ShadowStyle;
}

// En light las sombras web son muy tenues; en dark son bastante más marcadas.
const lightShadows: ThemeShadows = {
  card: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 2 },
  raised: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 6 },
  pop: { shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.16, shadowRadius: 32, elevation: 16 },
};

const darkShadows: ThemeShadows = {
  card: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.35, shadowRadius: 3, elevation: 2 },
  raised: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  pop: { shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.55, shadowRadius: 32, elevation: 16 },
};

// -----------------------------------------------------------------------------
// 4. ESCALAS INDEPENDIENTES DEL ESQUEMA (iguales en light y dark)
// -----------------------------------------------------------------------------

/** Espaciado — múltiplos de 4/8, el grid de facto de la web. */
export const spacing = {
  /** 2 — micro-gaps (dots, líneas de meta) */
  xxs: 2,
  /** 4 — gap interno chico */
  xs: 4,
  /** 8 — gap entre chips/pills, margen vertical de cards */
  sm: 8,
  /** 12 — gap interno de card, separación de secciones */
  md: 12,
  /** 16 — padding horizontal de pantalla y de cards (el más usado) */
  lg: 16,
  /** 18 — padding de sheets, header de pantalla */
  xl: 18,
  /** 24 — bloques grandes / empty states */
  xxl: 24,
} as const;

/** Radios — escala única de la web: 8 / 12 / 16 + pill + círculo. */
export const radius = {
  /** 8 — inputs chicos, íconos-botón, ítems de picker. --radius-sm */
  sm: 8,
  /** 12 — DEFAULT: cards, filas de hábito, secciones, toasts. --radius */
  md: 12,
  /** 16 — cards destacadas, botón primario, sheets, modales. --radius-lg */
  lg: 16,
  /** 999 — pills, chips, switch, barras de progreso, tag-chips. --radius-pill */
  pill: 999,
  /** 9999 — círculo perfecto: checkbox, FAB, avatar, dots. --radius-full (50%) */
  full: 9999,
} as const;

/**
 * Tipografía — stack del sistema. La web NO carga fuente externa, así que en RN
 * se usa la fuente por defecto de la plataforma (San Francisco / Roboto): no
 * seteés `fontFamily`. Tamaños en dp.
 */
export const fontSize = {
  /** 11 — label de tab, badges mini */
  tab: 11,
  /** 12 — meta-chips, hints, eyebrows/labels de sección (UPPERCASE) */
  meta: 12,
  /** 13 — small / subtítulos densos */
  small: 13,
  /** 14 — subtítulo de pantalla, chips, texto de body corto */
  body: 14,
  /** 15 — inputs de sheet, texto de tab (tablet) */
  bodyLg: 15,
  /** 16 — nombre de hábito / card text; en inputs evita el zoom de iOS al enfocar */
  card: 16,
  /** 17 — botón primario, body de nota */
  button: 17,
  /** 18 — nombre de gecko, marca */
  brand: 18,
  /** 22 — input grande de sheet */
  inputLg: 22,
  /** 26 — valor de stat, preview de hora (usar con tabularNums) */
  stat: 26,
  /** 28 — título de pantalla */
  title: 28,
  /** 30 — título de pantalla grande (notas) */
  titleLg: 30,
} as const;

/** Pesos — RN exige literales string. La app usa sobre todo 600/700/800. */
export const fontWeight = {
  /** 500 — body largo (notas) */
  medium: "500",
  /** 600 — semibold: card text, chips, subtítulos */
  semibold: "600",
  /** 700 — bold: nombres, botones, labels fuertes */
  bold: "700",
  /** 800 — extrabold: títulos de pantalla, valores de stat, racha */
  heavy: "800",
} as const;

/** Tracking (letterSpacing) recurrente, en dp. */
export const letterSpacing = {
  /** Títulos grandes (-0.02em ≈ sobre 28 → ~-0.56) */
  tight: -0.5,
  /** Eyebrows/labels UPPERCASE (0.04em) */
  eyebrow: 0.5,
} as const;

// -----------------------------------------------------------------------------
// 5. PALETA DE #TAGS — fija de 5 (plan gratis), pasteles tipo gelato
// -----------------------------------------------------------------------------
// El store asigna "el primer color libre" en este orden. Cada tag es dueño de su
// color (único por tag). Portado de `frontend/src/domain/tags.ts`.
export interface TagColor {
  /** Hex del chip (fondo pastel) */
  value: string;
  /** "r,g,b" para derivar el color del texto */
  rgb: string;
  /** Nombre de familia (referencia, no se muestra) */
  name: string;
}

// ESPEJO EXACTO de `frontend/src/domain/tags.ts` (mismo orden: el server guarda
// el hex y ambos clientes asignan "el primer color libre" en esta secuencia).
// El color es ÚNICO por tag en la DB → el largo de esta paleta ES el techo de
// etiquetas (12 = MAX_TAGS_PRO del backend; el plan gratis corta antes, en 5).
export const TAG_PALETTE: readonly TagColor[] = [
  { value: "#f4a6b6", rgb: "244,166,182", name: "fresa" },
  { value: "#f59e8e", rgb: "245,158,142", name: "coral" },
  { value: "#f7c293", rgb: "247,194,147", name: "durazno" },
  { value: "#f3d27a", rgb: "243,210,122", name: "amarillo" },
  { value: "#a8e0a0", rgb: "168,224,160", name: "verde" },
  { value: "#9fd9bf", rgb: "159,217,191", name: "menta" },
  { value: "#8fd9d0", rgb: "143,217,208", name: "turquesa" },
  { value: "#a8cdf0", rgb: "168,205,240", name: "cielo" },
  { value: "#93b4f0", rgb: "147,180,240", name: "azul" },
  { value: "#c4b3ee", rgb: "196,179,238", name: "lavanda" },
  { value: "#f0a6dd", rgb: "240,166,221", name: "rosa" },
  { value: "#cdd2dc", rgb: "205,210,220", name: "gris" },
] as const;

/**
 * Texto legible para un chip pastel: el mismo tono, oscurecido al 45%.
 * @param rgb "r,g,b" (ej. la prop `rgb` de un TagColor)
 */
export function tagInk(rgb: string): string {
  const [r, g, b] = rgb.split(",").map(Number);
  const f = 0.45;
  return `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
}

// -----------------------------------------------------------------------------
// 6. IDENTIDAD DE MARCA (landing / login web) — paleta ALTERNATIVA
// -----------------------------------------------------------------------------
// ⚠️ NO es la paleta de la app (navy). Es la piel "sticker" de la landing/auth
// de la web (coral/crema/dorado/azul + tinta), rediseñada en el commit
// `1c18a1d style(auth)`. La usa la pantalla de auth de mobile para replicar el
// login web. Valores 1:1 de frontend/src/features/auth/screens/auth.css (:root
// de .auth-page). En web-mobile el fondo visible es CREMA (el split coral+video
// es solo desktop). Fuentes reales (Bricolage Grotesque + Schibsted Grotesk) se
// cargan vía theme/fonts.ts (useBrandFonts). Ver DESIGN-TOKENS §10.
export const brand = {
  /** Fondo de página en desktop / acentos. --coral */
  coral: "#ef5a78",
  /** Coral oscuro: texto de error, sombra dura del shell. --coral-deep */
  coralDeep: "#8e2f4b",
  /** Fondo de la tarjeta y de la pantalla en mobile. --crema */
  crema: "#fff1dc",
  /** Azul: anillo de foco de inputs. --azul */
  azul: "#53c3f1",
  /** Dorado: botón submit y pestaña activa (sticker). --dorado */
  dorado: "#f5b53f",
  /** Dorado oscuro: "labio" de la sombra dura del botón/pestaña. --dorado-deep */
  doradoDeep: "#c98c1e",
  /** Tinta: TODO el texto sobre crema/blanco. --tinta */
  tinta: "#2a1220",
  // Derivados de tinta (mismos alfas que auth.css), para RN que necesita rgba:
  /** Texto secundario / subtítulo. rgba(tinta, .62) */
  tintaSoft: "rgba(42, 18, 32, 0.62)",
  /** Placeholder. rgba(tinta, .40) */
  tintaFaint: "rgba(42, 18, 32, 0.40)",
  /** Borde de input en reposo. rgba(tinta, .18) */
  tintaBorder: "rgba(42, 18, 32, 0.18)",
  /** Fondo del contenedor del switch. rgba(tinta, .06) */
  tintaTrack: "rgba(42, 18, 32, 0.06)",
  /** Blanco puro: fondo de inputs. */
  white: "#ffffff",
} as const;

// -----------------------------------------------------------------------------
// 7. ENSAMBLADO DEL THEME
// -----------------------------------------------------------------------------

export type ColorScheme = "light" | "dark";

/** Theme resuelto para un esquema concreto. */
export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  heat: HeatScale;
  shadow: ThemeShadows;
  spacing: typeof spacing;
  radius: typeof radius;
  fontSize: typeof fontSize;
  fontWeight: typeof fontWeight;
  letterSpacing: typeof letterSpacing;
}

export const lightTheme: Theme = {
  scheme: "light",
  colors: lightColors,
  heat: lightHeat,
  shadow: lightShadows,
  spacing,
  radius,
  fontSize,
  fontWeight,
  letterSpacing,
};

export const darkTheme: Theme = {
  scheme: "dark",
  colors: darkColors,
  heat: darkHeat,
  shadow: darkShadows,
  spacing,
  radius,
  fontSize,
  fontWeight,
  letterSpacing,
};

export const themes = { light: lightTheme, dark: darkTheme } as const;

// -----------------------------------------------------------------------------
// 7.5 ACENTOS — "temas de color" (espejo del selector de la web). El usuario
// elige un color y de él se derivan todos los tokens de acento (relleno, labio
// 3D, texto encima por luminancia, tinte suave). Base = DORADO (piel del login).
// -----------------------------------------------------------------------------
export interface Accent {
  id: string;
  name: string;
  /** Relleno del acento (botones/pills/checks/FAB). */
  value: string;
}

export const ACCENTS: readonly Accent[] = [
  { id: "dorado", name: "Dorado", value: "#f5b53f" },
  { id: "ambar", name: "Ámbar", value: "#eab308" },
  { id: "coral", name: "Coral", value: "#ef5a78" },
  { id: "naranja", name: "Naranja", value: "#f59e42" },
  { id: "verde", name: "Verde", value: "#22c55e" },
  { id: "turquesa", name: "Turquesa", value: "#14b8a6" },
  { id: "azul", name: "Azul", value: "#53c3f1" },
  { id: "violeta", name: "Violeta", value: "#7c3aed" },
  { id: "rosa", name: "Rosa", value: "#ec4899" },
] as const;

export const DEFAULT_ACCENT_ID = "dorado";

function hexToRgbTuple(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function toHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
function darkenHex(hex: string, amt: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return toHex(r * (1 - amt), g * (1 - amt), b * (1 - amt));
}
function lightenHex(hex: string, amt: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return toHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}
/** ¿El color es "claro" y necesita texto/íconos oscuros encima? (dorado, amarillo…). */
function isLightColor(hex: string): boolean {
  const [r, g, b] = hexToRgbTuple(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65;
}

// Ink oscuro de marca (tinta) para texto/íconos sobre acentos claros.
const ACCENT_INK = "#2a1220";

function accentColorsFor(val: string, scheme: ColorScheme): Partial<ThemeColors> {
  const [r, g, b] = hexToRgbTuple(val);
  const light = isLightColor(val);
  const dark = scheme === "dark";
  return {
    accent: val,
    accentHover: darkenHex(val, 0.12),
    accentDeep: darkenHex(val, 0.26),
    onAccent: light ? ACCENT_INK : "#ffffff",
    accentText: dark ? lightenHex(val, 0.5) : darkenHex(val, light ? 0.3 : 0.05),
    accentSoft: `rgba(${r}, ${g}, ${b}, ${dark ? 0.22 : 0.16})`,
  };
}

// Escala del heatmap (0..3) derivada del acento: 0 = celda vacía (neutral del
// esquema), 1..3 = intensidad creciente del color elegido. Así el heatmap de
// hábitos deja de ser verde fijo y sigue el tema.
function accentHeat(val: string, scheme: ColorScheme, base: HeatScale): HeatScale {
  const dark = scheme === "dark";
  return {
    0: base[0],
    1: dark ? darkenHex(val, 0.58) : lightenHex(val, 0.62),
    2: dark ? darkenHex(val, 0.3) : lightenHex(val, 0.32),
    3: val,
  };
}

/**
 * Resuelve el theme desde el esquema del sistema y el acento elegido. Acepta el
 * valor de `useColorScheme()` de RN (que puede ser `null`); default = light +
 * dorado. Los tokens de acento y la escala del heatmap se derivan del color.
 */
export function makeTheme(
  scheme: ColorScheme | null | undefined,
  accentId: string = DEFAULT_ACCENT_ID,
): Theme {
  const base = scheme === "dark" ? darkTheme : lightTheme;
  const accent = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  return {
    ...base,
    colors: { ...base.colors, ...accentColorsFor(accent.value, base.scheme) },
    heat: accentHeat(accent.value, base.scheme, base.heat),
  };
}

// Default: el theme claro (la identidad "por defecto" de la app).
export default lightTheme;
