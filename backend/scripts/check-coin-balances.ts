/**
 * Conciliación de la economía: ¿el saldo coincide con el libro mayor?
 *
 * Por qué existe: `coin_balances` es un ESPEJO de `coin_ledger`. La verdad auditable
 * es `SUM(coin_ledger.delta)`; el saldo existe solo para no sumar el libro entero en
 * cada lectura. Los dos se escriben en la misma transacción, así que en teoría no
 * pueden separarse — pero "en teoría" no es una garantía cuando hay dinero de por
 * medio, y un `UPDATE coin_balances` hecho a mano en una consola de producción
 * rompería la invariante sin dejar rastro.
 *
 * Esto NO es un test: un test con mocks no probaría nada acá (el mock cuadraría
 * siempre). Es una verificación contra la base real, para correr antes de un deploy
 * o cuando algo huela raro.
 *
 * Sale con código 1 si encuentra un descuadre, para poder encadenarlo en un script.
 *
 * Uso:  npx ts-node scripts/check-coin-balances.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const saldos = await prisma.coinBalance.findMany();
  // Suma del libro agrupada por usuario y moneda: una query, no una por usuario.
  const sumas = await prisma.coinLedger.groupBy({
    by: ['userId', 'currency'],
    _sum: { delta: true },
  });

  const porClave = new Map<string, number>();
  for (const s of sumas) {
    porClave.set(`${s.userId}|${s.currency}`, s._sum.delta ?? 0);
  }

  let descuadres = 0;

  // 1) Todo saldo tiene que coincidir con la suma de su libro.
  for (const b of saldos) {
    const suma = porClave.get(`${b.userId}|${b.currency}`) ?? 0;
    if (suma !== b.amount) {
      descuadres++;
      console.error(
        `DESCUADRE  ${b.userId}  ${b.currency}: saldo=${b.amount} libro=${suma} (dif ${b.amount - suma})`,
      );
    }
    porClave.delete(`${b.userId}|${b.currency}`);
  }

  // 2) Y al revés: movimientos en el libro sin fila de saldo. Es el caso que se
  //    escapa si solo se recorre `coin_balances`.
  for (const [clave, suma] of porClave) {
    if (suma !== 0) {
      descuadres++;
      const [userId, currency] = clave.split('|');
      console.error(`SIN SALDO  ${userId}  ${currency}: libro=${suma} pero no hay fila de saldo`);
    }
  }

  // 3) Un saldo negativo nunca debería existir: los gastos se descuentan con un
  //    updateMany condicional que exige fondos.
  for (const b of saldos.filter((x) => x.amount < 0)) {
    descuadres++;
    console.error(`NEGATIVO   ${b.userId}  ${b.currency}: ${b.amount}`);
  }

  const movimientos = await prisma.coinLedger.count();
  console.log(
    `\n${saldos.length} saldos · ${movimientos} movimientos · ` +
      (descuadres === 0 ? 'TODO CUADRA' : `${descuadres} PROBLEMA(S)`),
  );
  if (descuadres > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
