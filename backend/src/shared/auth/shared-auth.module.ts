import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';

// Configura el JWT propio (firma + verificación) y expone el guard a todos los
// controllers. Como es @Global y reexporta JwtModule, JwtService queda
// disponible para inyectar en cualquier módulo (p. ej. AuthService).
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        // expiresIn admite "7d"/"1h"/segundos; el tipo de la lib es estricto.
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN') ?? '7d',
        } as unknown as JwtSignOptions,
      }),
    }),
  ],
  providers: [JwtAuthGuard],
  exports: [JwtAuthGuard, JwtModule],
})
export class SharedAuthModule {}
