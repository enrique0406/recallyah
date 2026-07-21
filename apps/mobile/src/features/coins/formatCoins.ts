// Formato compacto para los saldos del HUD.
//
// ⚠️ ARCHIVO GEMELO de `recallyah/frontend/src/features/coins/formatCoins.ts`.
// Si tocás la regla acá, tocala allá. La web tiene los tests (7 casos en
// `formatCoins.test.ts`); mobile no tiene runner de tests todavía.
//
// Por qué existe: la cápsula vive en una barra fija de ancho limitado. Un saldo
// de 2.400.000 escrito entero son 9 caracteres y empuja el HUD sobre el título
// de la pantalla. Y no es hipotético: las monedas se acumulan para siempre y no
// hay nada que las gaste todavía.
//
// Techo de 4 caracteres visibles ("999K", "2,5M"), que es lo que la cápsula
// aguanta sin crecer. Se trunca hacia ABAJO en vez de redondear: mostrar "1M"
// cuando faltan monedas para el millón se lee como que ya lo tenés.
const UNIDADES = [
  { limite: 1_000_000_000, sufijo: "B" },
  { limite: 1_000_000, sufijo: "M" },
  { limite: 1_000, sufijo: "K" },
] as const;

export function formatCoins(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const v = Math.max(0, Math.floor(n));
  if (v < 1_000) return String(v);

  for (const { limite, sufijo } of UNIDADES) {
    if (v < limite) continue;
    const escala = v / limite;
    // Un decimal solo por debajo de 10 ("1,2M"); de ahí para arriba el decimal
    // no aporta nada y ocupa dos caracteres ("12,4M" vs "12M").
    if (escala < 10) {
      const truncado = Math.floor(escala * 10) / 10;
      const texto = truncado.toFixed(1).replace(".", ",");
      // "1,0M" sobra: si el decimal es cero, se cae.
      return texto.endsWith(",0") ? `${texto.slice(0, -2)}${sufijo}` : `${texto}${sufijo}`;
    }
    return `${Math.floor(escala)}${sufijo}`;
  }
  return String(v);
}

// Saldo ENTERO con separador de miles, para la tienda (donde sí hay ancho).
// La web usa `toLocaleString('es-CR')`; en RN/Hermes el ICU completo no siempre
// está disponible, así que el agrupado se hace a mano para que dé igual en los
// dos sistemas operativos.
export function formatCoinsFull(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const v = Math.max(0, Math.floor(n));
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
