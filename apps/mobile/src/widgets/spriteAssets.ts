// Un require() por sprite usado en el catálogo (Metro necesita el literal
// estático, no se puede armar la ruta en runtime). Son los 26 sprites que
// themes.ts referencia — axo_datos/gko_asustado/rana_diploma/rana_hamaca/
// rana_lentes/rana_pulgar están en assets/widget/sprites/ pero sin tema
// asignado todavía, así que no hace falta bundlearlos acá — MÁS los 4
// personajes nuevos de los widgets 4×2 (mapa/calendario/racha/eventos), que no
// pertenecen al catálogo de temas de themes.ts (no son skins de RecallyahStatus).
export const SPRITE_ASSETS: Readonly<Record<string, number>> = {
  axo_flex: require("../../assets/widget/sprites/axo_flex.png"),
  axo_porrista: require("../../assets/widget/sprites/axo_porrista.png"),
  axo_senala: require("../../assets/widget/sprites/axo_senala.png"),
  axo_hamaca: require("../../assets/widget/sprites/axo_hamaca.png"),
  axo_estudio: require("../../assets/widget/sprites/axo_estudio.png"),
  axo_pintor: require("../../assets/widget/sprites/axo_pintor.png"),
  axo_skull: require("../../assets/widget/sprites/axo_skull.png"),
  gko_atento: require("../../assets/widget/sprites/gko_atento.png"),
  gko_trofeo: require("../../assets/widget/sprites/gko_trofeo.png"),
  gko_sorpresa: require("../../assets/widget/sprites/gko_sorpresa.png"),
  gko_enojado: require("../../assets/widget/sprites/gko_enojado.png"),
  gko_pensativo: require("../../assets/widget/sprites/gko_pensativo.png"),
  gko_triste: require("../../assets/widget/sprites/gko_triste.png"),
  gko_confundido: require("../../assets/widget/sprites/gko_confundido.png"),
  gko_dormido: require("../../assets/widget/sprites/gko_dormido.png"),
  leg_lava: require("../../assets/widget/sprites/leg_lava.png"),
  leg_galaxia: require("../../assets/widget/sprites/leg_galaxia.png"),
  leg_cyber: require("../../assets/widget/sprites/leg_cyber.png"),
  leg_madera: require("../../assets/widget/sprites/leg_madera.png"),
  leg_marmol: require("../../assets/widget/sprites/leg_marmol.png"),
  leg_tinta: require("../../assets/widget/sprites/leg_tinta.png"),
  leg_espectro: require("../../assets/widget/sprites/leg_espectro.png"),
  leg_boceto: require("../../assets/widget/sprites/leg_boceto.png"),
  leg_cristal: require("../../assets/widget/sprites/leg_cristal.png"),
  rana_ok: require("../../assets/widget/sprites/rana_ok.png"),
  rana_asoma: require("../../assets/widget/sprites/rana_asoma.png"),

  // Widgets 4×2 nuevos (uno por widget, no son skins intercambiables).
  axo_lector: require("../../assets/widget/sprites/axo_lector.png"),
  gko_anotador: require("../../assets/widget/sprites/gko_anotador.png"),
  gko_campeon: require("../../assets/widget/sprites/gko_campeon.png"),
  axo_aprobado: require("../../assets/widget/sprites/axo_aprobado.png"),
};

// ancho/alto real (IHDR del PNG) de cada sprite de arriba — @expo/ui no
// soporta el modifier `aspectRatio` sobre <Image> en WidgetKit (ver
// RecallyahStatusWidget.tsx), así que el ratio hay que pasarlo explícito al
// wrapper en vez de dejar que SwiftUI lo derive del contenido. Si se
// reemplaza un sprite, actualizar su entrada acá (ancho / alto en px).
export const SPRITE_ASPECT_RATIOS: Readonly<Record<string, number>> = {
  axo_flex: 210 / 185,
  axo_porrista: 208 / 201,
  axo_senala: 230 / 184,
  axo_hamaca: 230 / 109,
  axo_estudio: 230 / 154,
  axo_pintor: 230 / 151,
  axo_skull: 197 / 190,
  gko_atento: 215 / 230,
  gko_trofeo: 216 / 230,
  gko_sorpresa: 214 / 230,
  gko_enojado: 230 / 227,
  gko_pensativo: 230 / 225,
  gko_triste: 212 / 229,
  gko_confundido: 230 / 228,
  gko_dormido: 218 / 230,
  leg_lava: 230 / 225,
  leg_galaxia: 230 / 227,
  leg_cyber: 230 / 229,
  leg_madera: 229 / 227,
  leg_marmol: 229 / 218,
  leg_tinta: 230 / 228,
  leg_espectro: 230 / 215,
  leg_boceto: 230 / 220,
  leg_cristal: 230 / 222,
  rana_ok: 230 / 208,
  rana_asoma: 228 / 52,

  axo_lector: 263 / 176,
  gko_anotador: 180 / 176,
  gko_campeon: 165 / 176,
  axo_aprobado: 200 / 176,
};
