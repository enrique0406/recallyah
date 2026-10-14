import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { connectWithRetry } from './connect-with-retry';

// Adaptador de persistencia base: expone el PrismaClient como provider inyectable.
// El pool de conexiones a MySQL se afina en la DATABASE_URL (connection_limit,
// pool_timeout) — ver .env.example.
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    // Un solo $connect() pierde la carrera contra MySQL en un reboot del VPS
    // y deja el proceso muerto (PM2 se rinde). Ver connect-with-retry.ts.
    await connectWithRetry(() => this.$connect(), {
      log: (msg) => this.logger.warn(msg),
    });
  }

  // Cierra el pool al apagar el proceso: sin esto, en despliegues/reinicios las
  // conexiones quedan colgadas y pueden agotar el límite de MySQL.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
