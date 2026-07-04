import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// Adaptador de persistencia base: expone el PrismaClient como provider inyectable.
// El pool de conexiones a MySQL se afina en la DATABASE_URL (connection_limit,
// pool_timeout) — ver .env.example.
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  // Cierra el pool al apagar el proceso: sin esto, en despliegues/reinicios las
  // conexiones quedan colgadas y pueden agotar el límite de MySQL.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
