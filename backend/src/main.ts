import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

// Falla rápido si la configuración crítica falta o es insegura (no arranca con
// el placeholder de .env.example en producción).
function validateConfig(config: ConfigService): void {
  const problems: string[] = [];
  if (!config.get('DATABASE_URL')) problems.push('DATABASE_URL no está definida');
  const secret = config.get<string>('JWT_SECRET') ?? '';
  if (!secret) problems.push('JWT_SECRET no está definida');
  else if (secret.length < 16 || /cambia|change|placeholder|secreto-largo/i.test(secret))
    problems.push('JWT_SECRET es débil o sigue siendo el placeholder de .env.example');
  if (problems.length) {
    new Logger('Bootstrap').error('Configuración inválida:\n - ' + problems.join('\n - '));
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  validateConfig(config);

  app.use(helmet({ crossOriginResourcePolicy: false }));

  // Sin ETag, Express no manda 304 con body vacío a clientes sin caché HTTP
  // (apps nativas) — siempre devuelve el JSON completo.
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
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const corsRaw = config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173';
  const lanOrigin =
    /^https?:\/\/(localhost|127\.0\.0\.1|[\w-]+\.local|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/;
  app.enableCors({
    origin: corsRaw.trim() === '*'
      ? true
      : (
          origin: string | undefined,
          cb: (err: Error | null, allow?: boolean) => void,
        ) => {
          const allowed = corsRaw.split(',');
          if (!origin || allowed.includes(origin) || lanOrigin.test(origin)) cb(null, true);
          else cb(new Error(`Origen no permitido por CORS: ${origin}`), false);
        },
    credentials: true,
  });

  const port = Number(config.get<string>('PORT') ?? 8787);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`API de Recallyah en http://0.0.0.0:${port}/api`);
}

void bootstrap();
