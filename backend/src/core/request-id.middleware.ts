import { randomUUID } from 'node:crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

declare module 'express' {
  interface Request {
    /** Id único de esta petición. Va en el log, en Sentry y en la respuesta. */
    id?: string;
  }
}

// Un id por petición, para poder CRUZAR las tres fuentes: el error en Sentry, la
// línea del log del servidor, y lo que reportó el usuario. Sin esto, un "me dio
// error a las 3pm" no se puede atar a nada.
//
// Se devuelve en la cabecera `X-Request-Id` a propósito: cuando alguien reporta un
// fallo, ese id es lo único que hace falta pedirle.
//
// Si el proxy de adelante ya trae uno (Cloudflare manda `cf-ray`), lo respetamos:
// así la traza cruza también el borde del CDN en vez de empezar de cero acá.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const upstream = req.header('x-request-id') || req.header('cf-ray');
    // Acotado: el header lo pone el cliente y no vamos a meter 10 KB de basura en
    // cada línea de log.
    req.id = upstream ? upstream.slice(0, 64) : randomUUID();
    res.setHeader('X-Request-Id', req.id);
    next();
  }
}
