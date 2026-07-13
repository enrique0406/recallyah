// Inicialización de Sentry. ESTE ARCHIVO SE IMPORTA PRIMERO, antes que nada más
// (ver la primera línea de main.ts).
//
// No es una manía de orden: Sentry instrumenta parcheando módulos (http, express,
// el propio Nest) EN EL MOMENTO en que se cargan. Si Nest se importa antes que
// esto, ya quedó cargado sin parchear y Sentry no ve nada — falla en silencio, que
// es la peor forma de fallar en una herramienta cuyo trabajo es avisarte.
//
// Por lo mismo carga dotenv acá: el ConfigModule de Nest lee el .env cuando se
// construye el módulo, y para entonces ya sería tarde.
import 'dotenv/config';
import * as Sentry from '@sentry/nestjs';

const dsn = process.env.SENTRY_DSN;

// Sin DSN, Sentry queda INERTE (no rompe, no envía). Es lo que queremos en
// desarrollo y en los tests: nadie necesita que su `throw` de prueba aterrice en
// el panel de producción.
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? 'development',

    // Sin `release`, Sentry no puede decirte QUÉ DEPLOY rompió qué: pierde el "esto
    // apareció en la v1.4" y descarta la telemetría de salud de release.
    //
    // Sale del entorno y NO de un `import '../package.json'`, aunque eso sería lo
    // obvio: importar un archivo de FUERA de src/ mueve el rootDir de TypeScript y
    // el build pasa a salir en `dist/src/main.js` en vez de `dist/main.js` — que es
    // justo la ruta que arranca PM2 (ecosystem.config.js). Compila igual y explota
    // recién en el deploy.
    //
    // En el VPS: SENTRY_RELEASE=$(git rev-parse --short HEAD) — así cada error te
    // dice exactamente qué commit lo trajo.
    release: process.env.SENTRY_RELEASE || undefined,

    // Cuánto se muestrea. `tracesSampleRate` es el APM (latencia de cada request):
    // arranca en 0 porque cuesta cuota y hoy lo que importa son los ERRORES. Subilo
    // a 0.1 cuando quieras ver percentiles de latencia.
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),

    // NO mandar PII automáticamente: sin esto, Sentry adjunta cookies y headers, o
    // sea el JWT de sesión del usuario. Un panel de errores no es lugar para
    // credenciales. El contexto que sí queremos (usuario, ruta, request-id) lo
    // adjuntamos a mano en AllExceptionsFilter, y controlado.
    sendDefaultPii: false,

    // SENTRY_DEBUG=1 imprime en el log lo que el SDK hace y lo que el servidor de
    // Sentry responde. Es la única forma de distinguir "no hubo errores" de "los
    // errores no están llegando" — que se ven exactamente igual desde afuera.
    debug: process.env.SENTRY_DEBUG === '1',
  });
}

export const sentryEnabled = !!dsn;
