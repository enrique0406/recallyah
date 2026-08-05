// Un require() por sprite usado en el catálogo (Metro necesita el literal
// estático, no se puede armar la ruta en runtime). Son los 26 sprites que
// themes.ts referencia — axo_datos/gko_asustado/rana_diploma/rana_hamaca/
// rana_lentes/rana_pulgar están en assets/widget/sprites/ pero sin tema
// asignado todavía, así que no hace falta bundlearlos acá.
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
};
