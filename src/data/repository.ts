import type { Completion, DayKey, Item, Note, PetState } from '../domain/types';
import { EMPTY_PET } from '../domain/pet';

// Snapshot completo del dominio. La app es local-first (§7): todo vive aquí.
export interface DataSnapshot {
  items: Item[];
  completions: Completion[];
  notes: Note[];
  pet: PetState; // mascota (gecko de racha)
  appDays: DayKey[]; // días (YYYY-MM-DD) en que se abrió la app → racha de conexión
}

export const EMPTY_SNAPSHOT: DataSnapshot = {
  items: [],
  completions: [],
  notes: [],
  pet: { ...EMPTY_PET },
  appDays: [],
};

// ---------------------------------------------------------------------------
// PUNTO DE CAMBIO PARA EL BACKEND.
//
// Todo el acceso a datos pasa por esta interfaz. Hoy se implementa contra
// localStorage (demo, local-first). Para migrar a un backend con MySQL,
// se crea un `ApiRepository implements Repository` que hable con tu API REST
// y se cambia UNA línea en data/store.ts. La UI no se entera.
// ---------------------------------------------------------------------------
export interface Repository {
  load(): Promise<DataSnapshot>;
  save(snapshot: DataSnapshot): Promise<void>;
}

const STORAGE_KEY = 'recallyah:v1';
const LEGACY_KEY = 'ritmo:v1'; // migración desde el nombre anterior

export class LocalRepository implements Repository {
  async load(): Promise<DataSnapshot> {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Migrar datos guardados con la clave anterior, si existen.
        raw = localStorage.getItem(LEGACY_KEY);
        if (raw) localStorage.setItem(STORAGE_KEY, raw);
      }
      if (!raw) return { ...EMPTY_SNAPSHOT };
      const parsed = JSON.parse(raw) as Partial<DataSnapshot>;
      // Migración: items viejos con `time` -> `startTime` (sin romper datos).
      const items = (parsed.items ?? []).map((it) => {
        const legacy = it as Item & { time?: string };
        if (legacy.time && !legacy.startTime) {
          const { time, ...rest } = legacy;
          return { ...rest, startTime: time } as Item;
        }
        return it;
      });
      return {
        items,
        completions: parsed.completions ?? [],
        notes: parsed.notes ?? [],
        // Mascota: merge sobre el default para tolerar snapshots viejos sin pet.
        pet: { ...EMPTY_PET, ...(parsed.pet ?? {}) },
        appDays: parsed.appDays ?? [],
      };
    } catch {
      return { ...EMPTY_SNAPSHOT };
    }
  }

  async save(snapshot: DataSnapshot): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }
}

// Cambiar aquí por `new ApiRepository(...)` cuando exista el backend.
export const repository: Repository = new LocalRepository();
