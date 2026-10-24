// Cuánto personal (encargados/entrenadores) incluye el plan de cada sede, y cuánto
// cuesta pasarse del cupo. Pasarse NO bloquea: solo cobra extra por persona.
// Mismo precio en todos los planes (Oscar, 23 oct); los $MX son una conversión
// estimada, ver recallyah-gym-billing-plans.md.
export const EXTRA_STAFF_PRICE_CRC = 2000;
export const EXTRA_STAFF_PRICE_MXN = 75;

export interface StaffCapacity {
  managers: { used: number; cap: number | null };
  trainers: { used: number; cap: number | null };
  extraManagers: number;
  extraTrainers: number;
  extraCount: number;
  extraFeePerPerson: number;
  extraFee: number;
}

/** El cupo total del gym = suma del cupo de cada sede ACTIVA; una sede sin tope deja todo sin tope. */
function sumCap(branches: Array<{ maxManagers: number | null; maxTrainers: number | null }>, key: 'maxManagers' | 'maxTrainers'): number | null {
  let total = 0;
  for (const b of branches) {
    const v = b[key];
    if (v == null) return null;
    total += v;
  }
  return total;
}

export function staffCapacity(
  branches: Array<{ maxManagers: number | null; maxTrainers: number | null }>,
  used: { managers: number; trainers: number },
  currency: string,
): StaffCapacity {
  const managersCap = sumCap(branches, 'maxManagers');
  const trainersCap = sumCap(branches, 'maxTrainers');
  const extraManagers = managersCap == null ? 0 : Math.max(0, used.managers - managersCap);
  const extraTrainers = trainersCap == null ? 0 : Math.max(0, used.trainers - trainersCap);
  const extraFeePerPerson = currency === 'MXN' ? EXTRA_STAFF_PRICE_MXN : EXTRA_STAFF_PRICE_CRC;
  const extraCount = extraManagers + extraTrainers;
  return {
    managers: { used: used.managers, cap: managersCap },
    trainers: { used: used.trainers, cap: trainersCap },
    extraManagers,
    extraTrainers,
    extraCount,
    extraFeePerPerson,
    extraFee: extraCount * extraFeePerPerson,
  };
}
