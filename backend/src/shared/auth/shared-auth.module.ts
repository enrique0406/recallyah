import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { JwtSignOptions, JwtVerifyOptions } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AdminGuard } from './admin.guard';

// Configura el JWT propio (firma + verificación) y expone los guards a todos los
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
        // Algoritmo FIJADO en firma Y verificación. Sin pinnearlo, `verify()` acepta
        // cualquier algoritmo que declare el token: es el vector del ataque de
        // confusión (RS256→HS256) y de `alg:none`. jsonwebtoken@9 ya rechaza `none`
        // y no hay clave asimétrica que confundir, así que hoy no es explotable —
        // pero fijarlo lo cierra por diseño y no depende de la versión de la lib.
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN') ?? '7d',
          algorithm: 'HS256',
        } as unknown as JwtSignOptions,
        verifyOptions: {
          algorithms: ['HS256'],
        } as unknown as JwtVerifyOptions,
      }),
    }),
  ],
  providers: [JwtAuthGuard, AdminGuard],
  exports: [JwtAuthGuard, AdminGuard, JwtModule],
})
export class SharedAuthModule {}
