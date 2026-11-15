// PRIMERO DE TODO, antes de cualquier otro import: Sentry instrumenta parcheando
// módulos cuando se cargan (http, express, Nest). Si Nest se importa antes, ya
// quedó cargado sin parchear y Sentry no ve nada — y falla en silencio.
import './instrument';

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, BadRequestException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { join } from 'node:path';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { friendlyValidationMessage } from './shared/validation/friendly-message';

// Falla rápido si la configuración crítica falta o es insegura (no arranca con
// el placeholder de .env.example en producción).
function validateConfig(config: ConfigService): void {
  const problems: string[] = [];
  if (!config.get('DATABASE_URL')) problems.push('DATABASE_URL no está definida');
  const secret = config.get<string>('JWT_SECRET') ?? '';
  if (!secret) problems.push('JWT_SECRET no está definida');
  else if (secret.length < 32 || /cambia|change|placeholder|secreto-largo/i.test(secret))
    problems.push(
      'JWT_SECRET es débil (mínimo 32 caracteres) o sigue siendo el placeholder de .env.example',
    );
  if (problems.length) {
    new Logger('Bootstrap').error('Configuración inválida:\n - ' + problems.join('\n - '));
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  validateConfig(config);
  const isProd = config.get<string>('NODE_ENV') === 'production';

  // Detrás de un proxy/CDN (Cloudflare, Nginx, el balanceador del hosting) la IP
  // real llega en X-Forwarded-For. Sin esto el rate limit (ThrottlerGuard) vería
  // a TODO el mundo como la misma IP (la del proxy) y sería inútil.
  app.set('trust proxy', 1);

  // Tope de tamaño del body: un JSON gigante puede agotar memoria (DoS barato).
  // Ningún endpoint legítimo manda más de ~100 KB.
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: true });

  // Cabeceras de seguridad (Helmet: HSTS, X-Content-Type-Options, etc.).
  // CORP en 'cross-origin' (no desactivado): declara explícitamente que el API
  // se consume desde el origen del frontend, sin romper la LAN.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // HSTS solo tiene efecto sobre HTTPS; forzamos un año en producción.
      hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );
  // Sin esto, Express manda ETag y responde 304 con body vacío en GETs
  // repetidos (ej. /api/data) — clientes sin caché HTTP propia (apps
  // nativas) reciben "nada" en vez del JSON completo.
  app.getHttpAdapter().getInstance().set('etag', false);
  app.use(cookieParser());

  // TEMPORAL — diagnóstico de "no carga nada" desde la app móvil. Quitar
  // una vez confirmado el origen. No loguea el valor del token.
  app.use((req: any, res: any, next: any) => {
    const hasAuth = typeof req.headers['authorization'] === 'string';
    const authPrefix = hasAuth ? req.headers['authorization'].slice(0, 7) : null;
    const start = Date.now();
    res.on('finish', () => {
      new Logger('DiagReq').log(
        `${req.method} ${req.originalUrl} auth=${hasAuth}(${authPrefix}) origin=${req.headers['origin'] ?? '-'} ua=${req.headers['user-agent'] ?? '-'} -> ${res.statusCode} (${Date.now() - start}ms)`,
      );
    });
    next();
  });
  // Imágenes de la biblioteca de ejercicios (fuera del prefijo /api).
  app.useStaticAssets(join(process.cwd(), 'assets'), { prefix: '/media/', maxAge: '30d' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      // El mensaje que ve la persona nunca es el técnico de class-validator
      // (ej. "fullName must be longer than..."): se traduce a español. El
      // detalle completo igual queda logueado server-side (ver friendly-message.ts).
      exceptionFactory: (errors) => new BadRequestException(friendlyValidationMessage(errors)),
    }),
  );

  const allowed = (config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  // En desarrollo permitimos además cualquier equipo de la LAN privada (localhost
  // y rangos 10/172.16-31/192.168, en cualquier puerto), para probar desde el
  // móvil en la misma red. En PRODUCCIÓN solo valen los orígenes de CORS_ORIGIN:
  // nada de LAN abierta.
  const lanOrigin =
    /^https?:\/\/(localhost|127\.0\.0\.1|[\w-]+\.local|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/;
  app.enableCors({
    origin: (
      origin: string | undefined,
      cb: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Sin Origin = cliente no-navegador (curl, health check, webview) → CORS no
      // aplica; la autorización real la hace el JWT, no el CORS.
      if (!origin) return cb(null, true);
      if (allowed.includes(origin) || (!isProd && lanOrigin.test(origin)))
        return cb(null, true);
      cb(new Error(`Origen no permitido por CORS: ${origin}`), false);
    },
    credentials: true,
  });

  // Dispara OnModuleDestroy (cierre del pool de Prisma) en SIGTERM/SIGINT.
  app.enableShutdownHooks();

  const port = Number(config.get<string>('PORT') ?? 8787);
  // Interfaz de escucha. En PRODUCCIÓN, loopback: el API vive DETRÁS de Nginx (o
  // del túnel de Cloudflare), que ya escucha en 127.0.0.1:8787. Bindear a 0.0.0.0
  // en el VPS deja el puerto accesible directo desde internet —saltándose TLS,
  // Nginx y el rate-limit por IP real de Cloudflare— si el firewall no lo cierra.
  // Loopback por defecto es la red que no depende de que el firewall esté bien.
  //
  // En dev sí hace falta 0.0.0.0: el teléfono le pega al backend por la IP de LAN.
  // BIND_HOST lo hace explícito para casos raros (contenedor que necesita 0.0.0.0
  // con el firewall del host cerrado).
  const host = config.get<string>('BIND_HOST') ?? (isProd ? '127.0.0.1' : '0.0.0.0');
  await app.listen(port, host);
  const log = new Logger('Bootstrap');
  log.log(`API de Recallyah en http://${host}:${port}/api`);

  // El fallo silencioso más caro del deploy: en producción, detrás de Cloudflare,
  // con TRUST_CF_HEADER apagado, el rate limiter ve SIEMPRE la IP del proxy. O sea:
  // TODO el tráfico del mundo cuenta como una sola IP, el límite se agota en
  // segundos y la API queda dando 429 a todo el mundo. Y no rompe nada en el
  // arranque, así que nadie se entera hasta que los usuarios se quejan.
  if (isProd && config.get<string>('TRUST_CF_HEADER') !== 'true') {
    log.warn(
      '⚠️  TRUST_CF_HEADER no está en "true". Si el API está detrás de Cloudflare (o de cualquier proxy), ' +
        'el rate limit ve la IP del PROXY y trata a todos los usuarios como uno solo. ' +
        'Poné TRUST_CF_HEADER=true en el .env del servidor. Si el API es directo a internet, ignorá esto.',
    );
  }
}

void bootstrap().catch((err: unknown) => {
  const detail = err instanceof Error ? (err.stack ?? err.message) : String(err);
  new Logger('Bootstrap').error(`Arranque abortado: ${detail}`);
  process.exit(1);
});
