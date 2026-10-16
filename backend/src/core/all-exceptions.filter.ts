import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Request, Response } from 'express';

// Filtro global: normaliza TODA respuesta de error a un shape consistente y
// nunca filtra stack traces ni internals al cliente. Loguea los 5xx y los manda a
// Sentry con el contexto de la petición.
//
// Por qué la captura va ACÁ y no con el decorador `@SentryExceptionCaptured()` que
// ofrece @sentry/nestjs: ese decorador ignora todo lo que sea una HttpException
// —lo considera "error esperado"— y eso incluye las de 5xx. Un
// ServiceUnavailableException (el 503 del healthcheck cuando MySQL se cae) o un
// InternalServerErrorException lanzado a mano NO llegarían nunca a Sentry. La regla
// que queremos es por STATUS, no por tipo: 5xx = algo se rompió, avisá.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    // Mensaje: el de la HttpException (validación, 401, etc.); genérico para 5xx.
    let message: string | string[] = 'Error interno del servidor';
    // Código tipado opcional (p. ej. 'insufficient', 'boost-active'): la UI decide con él.
    let code: string | undefined;
    if (isHttp) {
      const body = exception.getResponse();
      message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ?? exception.message);
      if (typeof body === 'object' && body && typeof (body as { code?: unknown }).code === 'string') {
        code = (body as { code: string }).code;
      }
    }

    if (status >= 500) {
      const requestId = req.id ?? '—';
      this.logger.error(
        `[${requestId}] ${req.method} ${req.url} -> ${status}`,
        exception as Error,
      );

      Sentry.withScope((scope) => {
        // El request-id es el hilo que ata este error con la línea del log del
        // servidor y con la cabecera X-Request-Id que vio el usuario.
        scope.setTag('request_id', requestId);
        scope.setTag('http_status', String(status));
        // Quién lo sufrió. Solo el id: el email es PII y no hace falta para
        // depurar (y sendDefaultPii está en false justamente para no filtrarlo).
        const userId = (req as Request & { user?: { userId?: string } }).user?.userId;
        if (userId) scope.setUser({ id: userId });
        scope.setContext('request', {
          method: req.method,
          url: req.url,
          // La IP real (detrás de Cloudflare/nginx) — útil para distinguir "se
          // rompió para todos" de "se rompió para uno".
          ip: req.ip,
        });
        // Agrupación: sin esto, Sentry agrupa por el stack, y 500 errores
        // distintos de la misma ruta se mezclan con los de otras.
        scope.setFingerprint(['{{ default }}', req.method, req.route?.path ?? req.url]);
        Sentry.captureException(exception);
      });
    }

    res.status(status).json({
      statusCode: status,
      message,
      ...(code ? { code } : {}),
      path: req.url,
    });
  }
}
