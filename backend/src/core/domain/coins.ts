// Economía de monedas — reglas puras, sin DB.
//
// Dos monedas, y la diferencia importa:
//   geckcoin 🥈 — se GANA con constancia. Nunca se compra.
//   gcoin    🥇 — se COMPRA con plata real. Se gana muy poco.
//
// ⚠️ Los dos nombres se parecen escritas y un typo mueve dinero real. La defensa no
// es solo el enum de Prisma; ver `coins.spec.ts` y la nota en el repositorio:
//   1. El enum de Prisma corta a nivel de tipos y de DB.
//   2. El cliente NUNCA manda la moneda: el otorgamiento diario acredita geckcoin
//      hardcodeado en el servidor.
//   3. La conversión es una función de UNA SOLA DIRECCIÓN (gcoin → geckcoin). La
//      dirección prohibida no es una validación que se pueda olvidar: no existe.
//
// Vive en core/domain por la misma razón que plan-limits.ts y pet-points.ts: lo
// necesitan varios módulos y meterlo en uno crea ciclos de import.

// Tope diario de geckcoin según cuántos eventos tenías PROGRAMADOS ese día.
// Más eventos programados = más techo, pero con rendimientos decrecientes y un
// techo duro: la idea es premiar tener un día cargado, no premiar inflar la lista.
//
// `hastaEventos` es el último número de eventos del tramo (inclusive).
export const GECKCOIN_DAILY_TIERS = [
  { hastaEventos: 3, monedas: 5 },
  { hastaEventos: 7, monedas: 8 },
  { hastaEventos: 14, monedas: 12 },
  { hastaEventos: Infinity, monedas: 12 }, // techo: de 15 en adelante no sube más
] as const;

// Techo duro por día. Aplica IGUAL a Pro que a gratis: Pro no gana más monedas,
// compensa con gcoin incluidas en la suscripción. Si Pro ganara más geckcoin, la
// moneda "de constancia" pasaría a ser una moneda "de plata" y se rompe la premisa.
export const GECKCOIN_DAILY_CAP = 12;

// 1 gcoin compra 2 geckcoin. SOLO en esa dirección. Los packs de cambio
// (divisas-catalog.ts) usan exactamente esta tasa: geckcoinOut = gcoinCost * 2.
export const GCOIN_TO_GECKCOIN = 2;

// Geckcoin que paga un rewarded de la tienda (POST /coins/ad-reward). Fuente
// única del monto: el cliente tiene que leer el mismo número o promete una
// cantidad y el saldo sube otra.
export const AD_REWARD_GECKCOIN = 5;

// Techo de geckcoin del día según los eventos programados.
export function dailyCapFor(eventosProgramados: number): number {
  if (eventosProgramados <= 0) return 0;
  for (const tramo of GECKCOIN_DAILY_TIERS) {
    if (eventosProgramados <= tramo.hastaEventos) return tramo.monedas;
  }
  return GECKCOIN_DAILY_CAP;
}

// Cuántas geckcoin corresponden por el día.
//
// Cumplimiento parcial: proporcional al porcentaje, redondeado HACIA ABAJO. Que sea
// hacia abajo es deliberado — con redondeo normal, cumplir la mitad de un día de 3
// eventos pagaría lo mismo que cumplirlo entero.
export function claimableFor(eventosProgramados: number, eventosCumplidos: number): number {
  if (eventosProgramados <= 0) return 0; // sin nada programado no hay nada que cobrar
  const cap = dailyCapFor(eventosProgramados);
  // El cumplimiento se acota a [0, programados]: un `cumplidos` mayor que el
  // denominador (dato inconsistente) no puede pagar por encima del techo.
  const cumplidos = Math.max(0, Math.min(eventosCumplidos, eventosProgramados));
  return Math.floor((cap * cumplidos) / eventosProgramados);
}

// Cuántas geckcoin da convertir `gcoin`. Existe SOLO en esta dirección: no hay una
// `geckcoinToGcoin` y no debe agregarse. Comprar progreso con dinero es aceptable;
// convertir progreso en dinero convierte la app en una casa de cambio.
export function gcoinToGeckcoin(gcoin: number): number {
  if (gcoin <= 0) return 0;
  return Math.floor(gcoin) * GCOIN_TO_GECKCOIN;
}
