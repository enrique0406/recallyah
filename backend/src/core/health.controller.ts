import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../shared/prisma/prisma.service';

// Techo del ping a la base. Corto a propósito: un healthcheck que tarda es un
// healthcheck que no sirve — el monitor de uptime va a cortar antes que nosotros.
const DB_PING_TIMEOUT_MS = 2_000;

// Health check para balanceadores/orquestadores. Público y sin rate limit.
//
// TOCA LA BASE DE DATOS: antes solo confirmaba que el proceso Node respondía, así
// que con MySQL caído seguía devolviendo 200 y el monitor de uptime no veía la
// caída. Una app que no puede leer su base está caída, aunque el proceso viva.
//
// Un fallo devuelve 503 (no 500): es el código que los balanceadores entienden
// como "sacame de rotación".
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      // El timeout no es adorno: si MySQL no está caído sino COLGADO, la query se
      // queda esperando y el healthcheck nunca responde — indistinguible de un
      // proceso muerto para el monitor, pero además cada sondeo retiene una
      // conexión del pool.
      await this.withTimeout(this.prisma.$queryRaw`SELECT 1`, DB_PING_TIMEOUT_MS);
    } catch {
      throw new ServiceUnavailableException({ status: 'error', db: 'unreachable' });
    }
    return { status: 'ok', db: 'ok', ts: new Date().toISOString() };
  }

  private withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
    return Promise.race([
      work,
      new Promise<never>((_, reject) =>
        // unref: el timer no debe mantener vivo el proceso al apagarse.
        setTimeout(() => reject(new Error('db-timeout')), ms).unref(),
      ),
    ]);
  }
}
