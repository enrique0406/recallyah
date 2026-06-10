import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

// Filtro global: normaliza TODA respuesta de error a un shape consistente y
// nunca filtra stack traces ni internals al cliente. Loguea los 5xx.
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
    if (isHttp) {
      const body = exception.getResponse();
      message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ?? exception.message);
    }

    if (status >= 500) {
      this.logger.error(`${req.method} ${req.url} -> ${status}`, exception as Error);
    }

    res.status(status).json({
      statusCode: status,
      message,
      path: req.url,
    });
  }
}
