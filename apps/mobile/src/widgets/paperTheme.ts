// Paleta de los 4 widgets 4×2 nuevos (Mapa del hábito, Calendario, Racha,
// Eventos de hoy) — copiada literal de recallyah-widgets-4x2.html (modo
// claro; los widgets no responden a dark mode, misma decisión ya tomada para
// RecallyahStatus/RecallyahEvents, ver PROGRESS.md criterio #8). Identidad
// visual PROPIA (papel crema + llama), separada del catálogo de skins de
// RecallyahStatus y del navy fijo que tenía el viejo RecallyahEvents.
//
// Compartida entre iOS (SwiftUI) y Android (react-native-android-widget) para
// que no queden 8 copias de estos hex divergiendo.
export const PAPER_BG = "#FBF1DE";
export const PAPER_CARD = "#FFFFFF";
export const PAPER_INK = "#2B2723";
export const PAPER_MUTED = "#A79E90";
export const PAPER_LINE = "#EFE2CB";
export const PAPER_FLAME = "#F5A524";
export const PAPER_FLAME_2 = "#FFD873";
export const PAPER_FLAME_INK = "#412402";
export const PAPER_CHIP = "#FAC775";

// Escala de intensidad del heatmap (Mapa del hábito), nivel 0..3 de HeatCell
// (domain/metrics.ts). El mockup usa 5 paradas (g0..g4) para datos de ejemplo
// 0..4; el dominio real solo tiene 0..3, así que acá quedan 4.
export const PAPER_HEAT: readonly [string, string, string, string] = [
  "#EDE7DA",
  "#C9E6C0",
  "#8ED08A",
  "#4FB05C",
];

// Radio de esquina de los widgets 4×2, como fracción de min(width, height) —
// mismo criterio que CORNER_RADIUS_FRAC en RecallyahEventsWidget.android.tsx
// (0.235 × 110dp ≈ 26px, el radio fijo que usa el mockup para su marco de
// 364×170).
export const PAPER_CORNER_RADIUS_FRAC = 0.235;
