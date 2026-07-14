/**
 * ¿Este proceso es el que corre las tareas programadas?
 *
 * Hoy PM2 arranca con `instances: 1` (ecosystem.config.js), así que siempre es
 * true. Pero el día que alguien ponga `instances: 'max'` para escalar, CADA proceso
 * levantaría su propio @Cron y el usuario recibiría el push del gecko duplicado —
 * una vez por instancia. Es el clásico bug que aparece recién en producción, el día
 * del escalado, y que nadie asocia con un cambio de config de PM2.
 *
 * PM2 en modo cluster numera los procesos en NODE_APP_INSTANCE (0, 1, 2, …). Solo
 * el 0 corre los crons; el resto atiende requests y nada más.
 *
 * No reemplaza a mover el cron a un worker aparte (que es lo correcto a mediano
 * plazo): es la red que evita el desastre mientras tanto.
 */
export function esInstanciaDeCron(): boolean {
  const id = process.env.NODE_APP_INSTANCE;
  return id === undefined || id === '0';
}
