import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** Cuánto se queda el armazón en pantalla tras el splash, aunque los datos ya
 *  estén. Equivale al `SKELETON_MIN_MS` del BootGate del web. */
export const SKELETON_MIN_MS = 1200;

// LA VENTANA DEL ARMAZÓN
//
// El problema: `_layout.tsx` hace prefetch del snapshot en paralelo con el
// splash. Para cuando las pantallas montan, los datos YA están en caché, así que
// `isLoading` nunca llega a ser `true` y el armazón no se veía nunca — la lista
// aparecía de una.
//
// Por eso el mínimo NO puede depender de si hubo carga o no: es una ventana de
// tiempo que se abre sola en cada arranque. Y arranca cuando se va el SPLASH, no
// cuando montan las pantallas: las pantallas se montan detrás del splash (ver
// BootGate), así que contar desde su montaje gastaría el mínimo tapado, y al
// disolverse el splash ya estaríamos mostrando contenido.
//
// La ventana se abre UNA VEZ POR ARRANQUE. Cambiar de tab más tarde no la
// reabre: los datos ya están en memoria y meter 1.2s de espera inventada en cada
// navegación haría sentir la app más lenta de lo que es.

interface SkeletonWindow {
  /** ¿Sigue abierta la ventana? Mientras lo esté, las pantallas pintan armazón. */
  open: boolean;
  /** Arranca la cuenta regresiva. Lo llama el BootGate al disolverse el splash. */
  start: () => void;
}

const Ctx = createContext<SkeletonWindow>({ open: false, start: () => {} });

export function SkeletonWindowProvider({ children }: { children: ReactNode }) {
  // Nace ABIERTA: las pantallas que montan detrás del splash tienen que pintar el
  // armazón desde el minuto cero. Si naciera cerrada, al irse el splash veríamos
  // el contenido ya puesto y no habría nada que revelar.
  const [open, setOpen] = useState(true);
  const [running, setRunning] = useState(false);

  const start = useCallback(() => setRunning(true), []);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setOpen(false), SKELETON_MIN_MS);
    return () => clearTimeout(timer);
  }, [running]);

  const value = useMemo(() => ({ open, start }), [open, start]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Para el BootGate: abre la ventana al terminar el bloom del splash. */
export function useStartSkeletonWindow(): () => void {
  return useContext(Ctx).start;
}

/**
 * ¿Está el armazón en pantalla ahora mismo?
 *
 * Lo usa la capa de notificaciones del gecko: el orden del arranque es
 * splash → armazón → contenido → notificaciones, SIEMPRE. Un toast encima del
 * armazón anuncia algo sobre datos que el usuario todavía no puede ver.
 */
export function useSkeletonWindowOpen(): boolean {
  return useContext(Ctx).open;
}

/**
 * Decide si una pantalla muestra su armazón de carga.
 *
 * Dos motivos para mostrarlo, y con eso quedan cubiertos los dos casos:
 *  - la ventana de arranque sigue abierta (aunque los datos ya estén) → el
 *    armazón se VE siempre al abrir la app;
 *  - no hay datos todavía (`isLoading`) → sin internet, react-query se queda en
 *    `isLoading` mientras reintenta, así que el armazón acompaña toda la espera y
 *    recién al agotar los reintentos entra la pantalla de error.
 */
export function useSkeletonGate(isLoading: boolean): boolean {
  const { open } = useContext(Ctx);
  return isLoading || open;
}
