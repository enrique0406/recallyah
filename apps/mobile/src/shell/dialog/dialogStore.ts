// Cola de diálogos de la app. Singleton de módulo (igual que `coinFlight` y
// `AdService`): hay una sola pantalla y un solo diálogo a la vez, así que no
// tiene sentido instanciarlo por árbol de React.
//
// POR QUÉ NO ES UN HOOK: reemplaza a `Alert.alert`, que se llama desde
// cualquier lado —un `.catch()`, un handler suelto, una función auxiliar fuera
// del componente—. Una API de módulo se puede invocar desde ahí sin arrastrar
// props ni contexto, y el call site queda igual de corto que el Alert que
// reemplaza.
//
// El que PINTA es `<AppDialog />`, montado una vez en `app/_layout.tsx`. Sin él
// las promesas nunca resuelven, así que no lo saques del layout.
import i18n from "../../i18n/config";

/** Color y símbolo del diálogo. Define el badge de arriba y el botón principal. */
export type DialogTone =
  /** Informativo / decisión sin riesgo. Usa el acento del tema. */
  | "neutral"
  /** Acción que destruye datos: borrar, eliminar cuenta. Rojo/coral. */
  | "danger"
  /** Salió bien: compra hecha, sesión cerrada. Verde. */
  | "success"
  /** Algo falló y el usuario no hizo nada mal. Naranja. */
  | "warning"
  /** Premio: monedas ganadas por un anuncio. Dorado + moneda grande. */
  | "reward";

export interface DialogSpec {
  title: string;
  /** Cuerpo. Opcional: hay diálogos que se explican con el título solo. */
  message?: string;
  tone?: DialogTone;
  /** Texto del botón principal. Default: "Entendido" (info) / "Confirmar" (confirm). */
  confirmText?: string;
  /**
   * Texto del botón de cancelar. Su PRESENCIA es lo que convierte el diálogo en
   * una confirmación de dos botones: sin esto es un aviso de un solo botón.
   */
  cancelText?: string;
  /** Monedas ganadas, para el tono "reward": se dibujan grandes con su ícono. */
  coins?: number;
}

/** Una entrada viva de la cola: el pedido + cómo contestarle a quien lo hizo. */
export interface DialogEntry {
  /** Identidad estable para el `key` de React y para no re-animar de más. */
  id: number;
  spec: DialogSpec;
  /** `true` = tocó el botón principal. `false` = canceló, tocó el backdrop o el botón atrás. */
  responder: (confirmado: boolean) => void;
}

let proximoId = 1;
let cola: DialogEntry[] = [];
const oyentes = new Set<() => void>();

function avisar(): void {
  oyentes.forEach((oyente) => oyente());
}

/** Suscripción para `useSyncExternalStore` (ver `AppDialog.tsx`). */
export function subscribeDialog(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/**
 * El diálogo que toca mostrar, o `null` si no hay ninguno. La identidad del
 * objeto solo cambia cuando cambia el diálogo — requisito de
 * `useSyncExternalStore`, que compara por referencia y entraría en loop si acá
 * se armara un objeto nuevo en cada llamada.
 */
export function getDialogActual(): DialogEntry | null {
  return cola[0] ?? null;
}

/** Contesta el diálogo de adelante y deja pasar al siguiente de la cola. */
export function responderDialog(confirmado: boolean): void {
  const actual = cola[0];
  if (!actual) return;
  cola = cola.slice(1);
  avisar();
  // Resolvemos DESPUÉS de avisar: si el callback abre otro diálogo (pasa, por
  // ejemplo con "borrar" → "no se pudo borrar"), la cola ya está consistente.
  actual.responder(confirmado);
  flushIdle();
}

let superficieAbierta = false;
/** Otros `<Modal>` de RN (tarjeta diaria, etc.) que también tapan a AdMob. */
let overlaysExtra = 0;
const esperandoIdle: Array<() => void> = [];

function estaIdle(): boolean {
  return !superficieAbierta && cola.length === 0 && overlaysExtra === 0;
}

function flushIdle(): void {
  if (!estaIdle()) return;
  const waiters = esperandoIdle.splice(0);
  waiters.forEach((w) => w());
}

/** Lo llama `<AppDialog />` cuando el Modal nativo ya se fue. */
export function setDialogSurfaceOpen(open: boolean): void {
  superficieAbierta = open;
  if (estaIdle()) flushIdle();
}

/** Lo llama `AdSafeModal` al abrir/cerrar un `<Modal>` que no es el diálogo. */
export function retainNativeOverlay(): void {
  overlaysExtra += 1;
}

export function releaseNativeOverlay(): void {
  overlaysExtra = Math.max(0, overlaysExtra - 1);
  if (estaIdle()) flushIdle();
}

/** Techo para no colgar el botón de anuncio si iOS no dispara `onDismiss`. */
const IDLE_TECHO_MS = 1_800;

/**
 * Espera a que no quede ningún `<Modal>` nativo en pantalla. Hay que usarlo
 * ANTES de presentar un anuncio: si AdMob abre encima de un `<Modal>` de RN,
 * iOS no muestra el video (o lo muestra detrás) y la app se queda pegada.
 */
export function whenDialogSurfaceIdle(): Promise<void> {
  if (estaIdle()) return Promise.resolve();
  return new Promise((resolve) => {
    let listo = false;
    const terminar = () => {
      if (listo) return;
      listo = true;
      resolve();
    };
    const waiter = () => {
      clearTimeout(reloj);
      terminar();
    };
    const reloj = setTimeout(() => {
      const i = esperandoIdle.indexOf(waiter);
      if (i >= 0) esperandoIdle.splice(i, 1);
      terminar();
    }, IDLE_TECHO_MS);
    esperandoIdle.push(waiter);
  });
}

function encolar(spec: DialogSpec): Promise<boolean> {
  return new Promise<boolean>((resolver) => {
    cola = [...cola, { id: proximoId++, spec, responder: resolver }];
    avisar();
  });
}

// ─────────────────────────── API pública ───────────────────────────

/**
 * Aviso de un solo botón. Reemplazo directo de `Alert.alert(titulo, mensaje)`.
 * La promesa resuelve cuando lo cierran; casi nunca hace falta esperarla.
 */
export function dialogInfo(
  title: string,
  message?: string,
  opciones: { tone?: DialogTone; confirmText?: string } = {},
): Promise<void> {
  return encolar({
    title,
    message,
    tone: opciones.tone ?? "neutral",
    confirmText: opciones.confirmText,
  }).then(() => undefined);
}

/** Aviso de error. Mismo diálogo que `dialogInfo` pero con el tono de "algo falló". */
export function dialogError(title: string, message?: string): Promise<void> {
  return dialogInfo(title, message, { tone: "warning" });
}

/** Aviso de que algo salió bien (compra, cambio, guardado). */
export function dialogExito(title: string, message?: string): Promise<void> {
  return dialogInfo(title, message, { tone: "success" });
}

/**
 * Confirmación de dos botones. Resuelve `true` solo si tocaron el botón
 * principal: cancelar, el backdrop y el botón atrás de Android dan `false`.
 *
 *   if (await dialogConfirm({ title: "¿Borrar?", tone: "danger" })) borrar();
 */
export function dialogConfirm(spec: Omit<DialogSpec, "coins">): Promise<boolean> {
  return encolar({
    ...spec,
    tone: spec.tone ?? "neutral",
    cancelText: spec.cancelText ?? i18n.t("common.cancelar"),
  });
}

/** Premio de un anuncio recompensado: monedas grandes y tono dorado. */
export function dialogPremio(spec: {
  title: string;
  message?: string;
  coins: number;
  confirmText?: string;
}): Promise<void> {
  return encolar({ ...spec, tone: "reward" }).then(() => undefined);
}

/** Solo para tests: vacía la cola sin contestar. */
export function resetDialogs(): void {
  cola = [];
  superficieAbierta = false;
  overlaysExtra = 0;
  flushIdle();
  avisar();
}
