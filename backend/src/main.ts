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

  // Cabeceras de seguridad. crossOriginResourcePolicy off para no romper el
  // consumo del API desde el frontend en otro puerto/host de la LAN.
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const allowed = (config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173').split(',');
  // Permite los orígenes configurados + cualquier equipo de la LAN privada
  // (localhost y rangos 10/172.16-31/192.168, en cualquier puerto), para acceder
  // desde un dispositivo externo en la misma red. No abre a la internet pública.
  const lanOrigin =
    /^https?:\/\/(localhost|127\.0\.0\.1|[\w-]+\.local|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/;
  app.enableCors({
    origin: (
      origin: string | undefined,
      cb: (err: Error | null, allow?: boolean) => void,
    ) => {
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
