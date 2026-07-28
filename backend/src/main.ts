import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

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
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const origin = config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173';
  app.enableCors({
    origin: origin.trim() === '*' ? true : origin.split(','),
    credentials: true,
  });

  const port = Number(config.get<string>('PORT') ?? 8787);
  await app.listen(port);
  new Logger('Bootstrap').log(`API de Recallyah en http://localhost:${port}/api`);
}

void bootstrap();
