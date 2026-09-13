// Reintento de conexión a MySQL en el boot.
//
// El VPS arranca cloudflared y PM2 al mismo tiempo que MySQL. Nest hace un
// único $connect(): si MySQL todavía no escucha, el proceso muere en <10s.
// PM2 cuenta 10 de esos y se rinde — el túnel sigue vivo y api.recallyah.com
// responde `404 page not found`. Eso encaja con caídas aisladas a semanas
// de distancia (reboot por unattended-upgrades / mantenimiento), no con un
// bug de una ruta.
//
// Acá esperamos a MySQL DENTRO del mismo arranque, y dejamos el error real
// en el log para no volver a adivinar.

export const DEFAULT_CONNECT_ATTEMPTS = 20;
export const DEFAULT_CONNECT_DELAY_MS = 3_000;

export type SleepFn = (ms: number) => Promise<void>;

export interface ConnectWithRetryOptions {
  attempts?: number;
  delayMs?: number;
  sleep?: SleepFn;
  log?: (msg: string) => void;
}

export async function connectWithRetry(
  connect: () => Promise<unknown>,
  options: ConnectWithRetryOptions = {},
): Promise<void> {
  const attempts = options.attempts ?? DEFAULT_CONNECT_ATTEMPTS;
  const delayMs = options.delayMs ?? DEFAULT_CONNECT_DELAY_MS;
  const sleep =
    options.sleep ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? (() => undefined);

  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      await connect();
      if (i > 1) log(`MySQL listo en el intento ${i}/${attempts}`);
      return;
    } catch (e) {
      last = e;
      log(`MySQL no responde (intento ${i}/${attempts}): ${String(e)}`);
      if (i < attempts) await sleep(delayMs);
    }
  }
  throw last;
}
