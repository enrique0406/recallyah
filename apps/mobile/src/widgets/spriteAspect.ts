// Relación de aspecto real (ancho/alto del contenido visible, sin el margen
// transparente) de cada sprite en uso. Calculado UNA vez a partir del bbox de
// alfa de cada PNG (`assets/widget/sprites/*.png`) — no se recalcula en
// runtime porque decodificar 26 PNG en cada render del widget de Android sería
// carísimo para un `AppWidgetProvider`.
//
// Solo lo usa el widget de ANDROID: `ImageWidget` de react-native-android-widget
// exige `imageWidth`/`imageHeight` explícitos (a diferencia de SwiftUI en iOS,
// que ajusta el alto solo con `.aspectRatio(contentMode: .fit)`), así que acá
// hace falta la proporción real para no dejar el sprite con letterboxing dentro
// de su caja y que el anclaje inferior (ver RecallyahStatusWidget.android.tsx)
// quede pegado al borde real del dibujo, no al de una caja más alta que él.
//
// Si se agrega o recorta de nuevo un sprite, recalcular con PIL:
//   Image.open(f).convert("RGBA").split()[-1].getbbox()  →  (x0,y0,x1,y1)
//   ratio = (x1-x0) / (y1-y0)
export const SPRITE_ASPECT: Readonly<Record<string, number>> = {
  axo_flex: 1.1351,
  axo_porrista: 1.0348,
  axo_senala: 1.25,
  axo_hamaca: 2.1101,
  axo_estudio: 1.4935,
  axo_pintor: 1.5232,
  axo_skull: 1.0368,
  gko_atento: 0.9348,
  gko_trofeo: 0.9391,
  gko_sorpresa: 0.9304,
  gko_enojado: 1.0132,
  gko_pensativo: 1.0222,
  gko_triste: 0.9258,
  gko_confundido: 1.0088,
  gko_dormido: 0.9478,
  leg_lava: 1.0222,
  leg_galaxia: 1.0132,
  leg_cyber: 1.0044,
  leg_madera: 1.0088,
  leg_marmol: 1.0505,
  leg_tinta: 1.0088,
  leg_espectro: 1.0698,
  leg_boceto: 1.0455,
  leg_cristal: 1.036,
  rana_ok: 1.1058,
  rana_asoma: 4.3846,

  axo_lector: 1.4943,
  gko_anotador: 1.0227,
  gko_campeon: 0.9375,
  axo_aprobado: 1.1364,
};

/** Proporción del sprite, o 1 (cuadrado) si por algún motivo faltara en la tabla. */
export function spriteAspect(spriteName: string): number {
  return SPRITE_ASPECT[spriteName] ?? 1;
}
