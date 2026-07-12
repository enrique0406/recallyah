import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Item } from "@recallyah/schemas";
import { HabitCounterSheet } from "./HabitCounterSheet";

interface CounterSheetApi {
  open: (item: Item) => void;
}

const CounterSheetContext = createContext<CounterSheetApi>({ open: () => {} });

// Acceso al medio-modal de completado desde cualquier pantalla (Hábitos/Rutinas).
export function useCounterSheet(): CounterSheetApi {
  return useContext(CounterSheetContext);
}

// Monta el HabitCounterSheet UNA sola vez (en el root) y expone open(item). El
// sheet es un Modal → queda por encima de toda la navegación.
//
// PERF: el value del contexto va MEMOIZADO. Antes era un objeto literal nuevo en
// cada render del provider y, como `useCompleteCheck` (→ useContext) se usa dentro
// de CADA ItemCard y CADA HabitRow, el contexto ATRAVESABA sus React.memo: abrir o
// cerrar el sheet re-renderizaba la lista entera (dos veces por toque). Con el
// value estable, cada card se re-renderiza solo si cambian SUS props.
export function CounterSheetProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const close = useCallback(() => setItem(null), []);
  const api = useMemo<CounterSheetApi>(() => ({ open: setItem }), []);

  return (
    <CounterSheetContext.Provider value={api}>
      {children}
      <HabitCounterSheet item={item} onClose={close} />
    </CounterSheetContext.Provider>
  );
}
