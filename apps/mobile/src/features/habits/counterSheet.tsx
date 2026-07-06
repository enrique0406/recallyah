import { createContext, useContext, useState, type ReactNode } from "react";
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
export function CounterSheetProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  return (
    <CounterSheetContext.Provider value={{ open: setItem }}>
      {children}
      <HabitCounterSheet item={item} onClose={() => setItem(null)} />
    </CounterSheetContext.Provider>
  );
}
