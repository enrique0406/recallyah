// Catálogo de temas del widget 2×2. Copiado literal de WIDGETS.md sección 5 —
// no recalcular colores acá. `id` se persiste en preferencias del usuario
// (skin legendaria equipada): no renombrar.
//
// `copy` es el copy de ejemplo de la sección 5, usado tal cual para los temas
// cuyo estado no depende de un número (celebración, descanso, legendarios...).
// Los temas cuyo copy es dinámico (racha, pendientes, alerta) lo recalculan en
// resolveWidgetTheme y este campo queda solo de referencia/fallback.

export type WidgetTheme = {
  id: string;
  bgTop: string;
  bgBottom: string;
  halo?: { r: number; color: string }; // r en unidades de un viewBox 0 0 200 200, centrado en (100,119)
  sprite: string; // nombre de archivo en assets/widget/sprites, sin extensión
  textTone: "light" | "dark";
  copy: string;
};

export const WIDGET_THEMES: readonly WidgetTheme[] = [
  // Ajolote (rojo)
  { id: "axo_fuerza", bgTop: "#8E2247", bgBottom: "#5A1130", halo: { r: 78, color: "rgba(255,255,255,.13)" }, sprite: "axo_flex", textTone: "light", copy: "¡Racha de 7 días!" },
  { id: "axo_celebracion", bgTop: "#FFE0D2", bgBottom: "#FFB79E", halo: { r: 76, color: "rgba(255,255,255,.55)" }, sprite: "axo_porrista", textTone: "dark", copy: "¡Completaste el día!" },
  { id: "axo_senal", bgTop: "#E8A93B", bgBottom: "#C97D18", halo: { r: 78, color: "rgba(255,255,255,.18)" }, sprite: "axo_senala", textTone: "dark", copy: "Te falta 1 hábito" },
  { id: "axo_descanso", bgTop: "#FFCE8F", bgBottom: "#F79A5C", sprite: "axo_hamaca", textTone: "dark", copy: "Hoy toca descansar" },
  { id: "axo_estudio", bgTop: "#4A2244", bgBottom: "#2A122A", halo: { r: 80, color: "rgba(255,255,255,.13)" }, sprite: "axo_estudio", textTone: "light", copy: "Sesión de estudio" },
  { id: "axo_creacion", bgTop: "#FFD3CC", bgBottom: "#FFA9A0", halo: { r: 74, color: "rgba(255,255,255,.55)" }, sprite: "axo_pintor", textTone: "dark", copy: "Tu hábito creativo" },
  { id: "axo_offline", bgTop: "#2E1D33", bgBottom: "#150D1B", halo: { r: 76, color: "rgba(255,255,255,.09)" }, sprite: "axo_skull", textTone: "light", copy: "Perdiste la racha" },

  // Gecko (azul)
  { id: "gko_atento", bgTop: "#D6DCFF", bgBottom: "#A9B6FA", halo: { r: 76, color: "rgba(255,255,255,.55)" }, sprite: "gko_atento", textTone: "dark", copy: "Seguí anotando" },
  { id: "gko_trofeo", bgTop: "#FFD35E", bgBottom: "#F5A623", halo: { r: 78, color: "rgba(255,255,255,.22)" }, sprite: "gko_trofeo", textTone: "dark", copy: "¡Logro desbloqueado!" },
  { id: "gko_sorpresa", bgTop: "#9FD2FF", bgBottom: "#5FA8F0", halo: { r: 74, color: "rgba(255,255,255,.28)" }, sprite: "gko_sorpresa", textTone: "dark", copy: "¡Alguien te retó!" },
  { id: "gko_alerta", bgTop: "#232C7A", bgBottom: "#0F1440", halo: { r: 78, color: "rgba(255,255,255,.13)" }, sprite: "gko_enojado", textTone: "light", copy: "Tu racha corre riesgo" },
  { id: "gko_reflexion", bgTop: "#F5EEDC", bgBottom: "#E3D6B8", halo: { r: 76, color: "rgba(255,255,255,.6)" }, sprite: "gko_pensativo", textTone: "dark", copy: "Repasá tu semana" },
  { id: "gko_vacio", bgTop: "#BDC0DE", bgBottom: "#8E92BC", halo: { r: 74, color: "rgba(255,255,255,.32)" }, sprite: "gko_triste", textTone: "dark", copy: "No registraste nada" },
  { id: "gko_sindatos", bgTop: "#DED2F5", bgBottom: "#B39FEA", halo: { r: 74, color: "rgba(255,255,255,.55)" }, sprite: "gko_confundido", textTone: "dark", copy: "Todavía sin hábitos" },
  { id: "gko_noche", bgTop: "#2A3170", bgBottom: "#0D1030", halo: { r: 78, color: "rgba(255,255,255,.13)" }, sprite: "gko_dormido", textTone: "light", copy: "Día cerrado" },

  // Legendarios (skins desbloqueables)
  { id: "leg_lava", bgTop: "#5A1E0A", bgBottom: "#1C0806", halo: { r: 80, color: "rgba(255,120,40,.16)" }, sprite: "leg_lava", textTone: "light", copy: "¡Racha ardiendo!" },
  { id: "leg_galaxia", bgTop: "#1E2160", bgBottom: "#0A0B2A", halo: { r: 80, color: "rgba(140,160,255,.14)" }, sprite: "leg_galaxia", textTone: "light", copy: "Racha estelar" },
  { id: "leg_cyber", bgTop: "#2E1156", bgBottom: "#100626", halo: { r: 80, color: "rgba(120,220,255,.13)" }, sprite: "leg_cyber", textTone: "light", copy: "Modo turbo activo" },
  { id: "leg_madera", bgTop: "#3A2E1C", bgBottom: "#16120B", halo: { r: 80, color: "rgba(180,220,140,.12)" }, sprite: "leg_madera", textTone: "light", copy: "Raíces firmes" },
  { id: "leg_marmol", bgTop: "#7E6A8C", bgBottom: "#3F3050", halo: { r: 80, color: "rgba(255,255,255,.16)" }, sprite: "leg_marmol", textTone: "light", copy: "Hábito esculpido" },
  { id: "leg_tinta", bgTop: "#F2ECF7", bgBottom: "#D2C4E2", halo: { r: 78, color: "rgba(255,255,255,.6)" }, sprite: "leg_tinta", textTone: "dark", copy: "Trazo perfecto" },
  { id: "leg_espectro", bgTop: "#12343A", bgBottom: "#05171B", halo: { r: 80, color: "rgba(120,255,230,.12)" }, sprite: "leg_espectro", textTone: "light", copy: "Racha fantasma" },
  { id: "leg_boceto", bgTop: "#F8F3E9", bgBottom: "#E2D8C6", halo: { r: 78, color: "rgba(255,255,255,.7)" }, sprite: "leg_boceto", textTone: "dark", copy: "Apenas empezás" },
  { id: "leg_cristal", bgTop: "#E9DCFB", bgBottom: "#BCA0F2", halo: { r: 78, color: "rgba(255,255,255,.55)" }, sprite: "leg_cristal", textTone: "dark", copy: "Racha de cristal" },

  // Rana
  { id: "rana_ok", bgTop: "#FFF6E3", bgBottom: "#FFDFA6", halo: { r: 76, color: "rgba(255,255,255,.55)" }, sprite: "rana_ok", textTone: "dark", copy: "¡Hábito completado!" },
  { id: "rana_asoma", bgTop: "#2E5A6E", bgBottom: "#132C3A", sprite: "rana_asoma", textTone: "light", copy: "¿Qué toca hoy?" },
] as const;

const THEMES_BY_ID = new Map(WIDGET_THEMES.map((t) => [t.id, t]));

export function getWidgetTheme(id: string): WidgetTheme {
  const theme = THEMES_BY_ID.get(id);
  if (!theme) throw new Error(`Tema de widget desconocido: ${id}`);
  return theme;
}

// Tema que usan el placeholder/snapshot de WidgetKit (iOS) y la vista previa
// de la galería: ANTES de que la app haga su primer updateTimeline, el sistema
// invoca el componente con props vacías (sin themeId). Mismo fallback que la
// rama 8 (defensiva) de resolveWidgetTheme.
export const DEFAULT_WIDGET_THEME_ID = "rana_asoma";

/**
 * Como getWidgetTheme, pero NUNCA tira: cae al tema por defecto si `id` no
 * llegó o es desconocido. Úsese SOLO en el componente visual del widget (iOS
 * y Android) — ahí un id vacío es una situación normal y esperada (la galería
 * de widgets renderiza el componente sin datos reales antes de agregarlo), y
 * antes de este fix esa excepción dejaba el widget entero en negro (ver
 * WIDGETS.md / investigación 2026-08-04). El resto de los usos (WidgetSync,
 * resolveWidgetTheme) siguen con getWidgetTheme: ahí un id desconocido SÍ es
 * un bug real que no conviene silenciar.
 */
export function getWidgetThemeOrDefault(id: string | undefined): WidgetTheme {
  if (!id) return getWidgetTheme(DEFAULT_WIDGET_THEME_ID);
  return THEMES_BY_ID.get(id) ?? getWidgetTheme(DEFAULT_WIDGET_THEME_ID);
}

export const LEGENDARY_THEME_IDS: readonly string[] = WIDGET_THEMES.filter((t) =>
  t.id.startsWith("leg_"),
).map((t) => t.id);
