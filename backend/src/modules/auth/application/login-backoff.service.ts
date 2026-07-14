import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';

// Backoff exponencial por CORREO tras intentos fallidos de login.
//
// Por qué hace falta, si ya hay rate limit por IP: el límite por IP no frena un
// ataque DISTRIBUIDO (una contraseña por IP, miles de IPs) — que es exactamente
// como se hace un credential stuffing hoy. Y con bcrypt a 12 rondas cada intento
// nos cuesta ~250ms de CPU: no es solo un riesgo de cuenta robada, es un DoS de CPU
// barato para el atacante y caro para nosotros.
//
// El backoff es por correo, no por IP: es el atributo que el atacante NO puede
// rotar (está atacando ESA cuenta).
//
// Alternativa evaluada: Turnstile en el login. Se descartó por ahora porque le mete
// fricción y una dependencia externa al camino más caliente de la app; el backoff
// es invisible para el usuario legítimo, que casi nunca falla 5 veces seguidas.
//
// ⚠️ En memoria del proceso, igual que la cuota de IA: un restart limpia los
// contadores, y con varias instancias cada una lleva los suyos. Para la beta
// (instances: 1) alcanza; si esto escala, va a Redis.

const UMBRAL = 5; // intentos fallidos antes de empezar a demorar
const BASE_MS = 2_000; // primera espera tras cruzar el umbral
const MAX_MS = 15 * 60_000; // techo: 15 minutos
const OLVIDO_MS = 60 * 60_000; // sin intentos por 1h → se olvida la cuenta
const MAX_ENTRADAS = 50_000; // techo del Map: fuerza poda aunque no haya pasado la hora

interface Intentos {
  fallos: number;
  bloqueadoHasta: number; // epoch ms
  visto: number; // último intento (para la purga)
}

@Injectable()
export class LoginBackoffService {
  private readonly logger = new Logger(LoginBackoffService.name);
  private readonly porCorreo = new Map<string, Intentos>();
  private ultimaPurga = 0;

  /** Antes de verificar la contraseña: si está en penitencia, ni tocamos bcrypt. */
  assertPuedeIntentar(email: string): void {
    this.purgar();
    const e = this.porCorreo.get(email);
    if (!e) return;

    const restante = e.bloqueadoHasta - Date.now();
    if (restante > 0) {
      const segundos = Math.ceil(restante / 1000);
      throw new HttpException(
        `Demasiados intentos fallidos. Probá de nuevo en ${segundos} segundo${segundos === 1 ? '' : 's'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Login fallido: suma y, pasado el umbral, empieza a duplicar la espera. */
  registrarFallo(email: string): void {
    const ahora = Date.now();
    const e = this.porCorreo.get(email) ?? { fallos: 0, bloqueadoHasta: 0, visto: ahora };
    e.fallos += 1;
    e.visto = ahora;

    if (e.fallos > UMBRAL) {
      // 2s, 4s, 8s, 16s… hasta el techo.
      const espera = Math.min(BASE_MS * 2 ** (e.fallos - UMBRAL - 1), MAX_MS);
      e.bloqueadoHasta = ahora + espera;
      this.logger.warn(`Login: ${e.fallos} fallos para ${email} → espera ${espera / 1000}s`);
    }
    this.porCorreo.set(email, e);
  }

  /** Login exitoso: borrón y cuenta nueva (si no, el dueño quedaría penado). */
  registrarExito(email: string): void {
    this.porCorreo.delete(email);
  }

  // Purga perezosa: sin esto el Map guarda un registro por cada correo que alguna
  // vez falló — incluidos los millones que puede probar un atacante.
  //
  // Dos gatillos: por TIEMPO (una barrida por hora, olvida lo viejo) y por TAMAÑO.
  // El de tamaño es el que importa bajo ataque: un flood distribuido con millones de
  // correos únicos infla el Map DENTRO de la ventana horaria, antes de que la barrida
  // por tiempo llegue. Al cruzar el techo, se poda ya. Mismo patrón que el tvCache
  // del JwtAuthGuard (sweepIfLarge).
  private purgar(): void {
    const ahora = Date.now();
    const porTiempo = ahora - this.ultimaPurga >= OLVIDO_MS;
    const porTamano = this.porCorreo.size >= MAX_ENTRADAS;
    if (!porTiempo && !porTamano) return;

    this.ultimaPurga = ahora;
    for (const [email, e] of this.porCorreo) {
      if (ahora - e.visto > OLVIDO_MS) this.porCorreo.delete(email);
    }

    // Si tras soltar lo vencido sigue enorme (ataque activo, todo "fresco"), se
    // tiran las entradas SIN bloqueo pendiente: son las baratas de reconstruir y
    // las que un atacante infla más rápido. Las penitencias activas se conservan —
    // olvidarlas sería regalarle el reset al atacante.
    if (this.porCorreo.size >= MAX_ENTRADAS) {
      for (const [email, e] of this.porCorreo) {
        if (e.bloqueadoHasta <= ahora) this.porCorreo.delete(email);
      }
    }
  }
}
