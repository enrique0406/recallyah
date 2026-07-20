// Guardia anti-drift de la FÓRMULA DE PUNTOS.
//
// La misma fórmula vive en tres lugares y no se puede unificar hasta que los repos
// se junten:
//   1. backend/src/core/domain/pet-points.ts        ← fuente de verdad (persiste)
//   2. frontend/src/domain/pet.ts                   ← web
//   3. recallyah-mono/apps/mobile/src/domain/pet.ts ← móvil (otro repo)
//
// Por qué importa: el servidor es la autoridad, pero los clientes calculan los puntos
// en local para mover la barra del gecko al instante (el resync está debounceado). Si
// las fórmulas divergen, el usuario ve la barra saltar o retroceder unos segundos
// después de cada palomeo — un bug feo, intermitente y carísimo de diagnosticar.
//
// A diferencia de catalog-mobile-sync, acá NO se comparan los archivos byte a byte:
// los tres tienen contenido distinto alrededor. Se extraen y comparan las constantes
// que sí tienen que coincidir exacto.
//
// El móvil vive en otro repo: se resuelve con `import.meta.glob`, que devuelve {} si
// no está clonado al lado en vez de romper el CI.
import { describe, it, expect } from 'vitest';

const MOBILE_PATH = '../../../../recallyah-mono/apps/mobile/src/domain/pet.ts';

const raw = (mods: Record<string, string>) => Object.values(mods)[0];

const copiaMovil = import.meta.glob(
  '../../../../recallyah-mono/apps/mobile/src/domain/pet.ts',
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const copiaBackend = import.meta.glob('../../../backend/src/core/domain/pet-points.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const copiaWeb = import.meta.glob('./pet.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Normaliza saltos de línea y espacios para que un reformateo no dispare un falso
// positivo: lo que se compara es el VALOR, no cómo está escrito.
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

// `export const PHASE_BOUNDS = [0, 800, 1600, 2700] as const;` → "[0, 800, 1600, 2700]"
function phaseBounds(src: string): string | null {
  const m = src.match(/PHASE_BOUNDS\s*=\s*(\[[^\]]*\])/);
  return m ? norm(m[1]) : null;
}

// El bloque entero de POINT_TIERS, que es donde viven los tramos 10/5/2.
function pointTiers(src: string): string | null {
  const m = src.match(/POINT_TIERS\s*=\s*(\[[\s\S]*?\])\s*as const/);
  return m ? norm(m[1]) : null;
}

const web = raw(copiaWeb);
const backend = raw(copiaBackend);
const movil = raw(copiaMovil);

describe('fórmula de puntos: las tres copias no pueden driftar', () => {
  it('el backend y la web declaran los mismos PHASE_BOUNDS', () => {
    expect(phaseBounds(backend)).not.toBeNull();
    expect(phaseBounds(web)).toBe(phaseBounds(backend));
  });

  it('el backend y la web declaran los mismos POINT_TIERS', () => {
    expect(pointTiers(backend)).not.toBeNull();
    expect(pointTiers(web)).toBe(pointTiers(backend));
  });

  it.runIf(movil)('el móvil declara los mismos PHASE_BOUNDS', () => {
    expect(phaseBounds(movil)).toBe(phaseBounds(backend));
  });

  it.runIf(movil)('el móvil declara los mismos POINT_TIERS', () => {
    expect(pointTiers(movil)).toBe(pointTiers(backend));
  });

  it.skipIf(movil)(`no se encontró el repo del móvil (${MOBILE_PATH}): sin comparar`, () => {
    // Marcador explícito: si estos aparecen como "skipped" en CI es porque el repo del
    // móvil no está clonado al lado, NO porque las fórmulas coincidan.
    expect(true).toBe(true);
  });
});

describe('GECKO_SPAN sigue atado al último umbral de fase', () => {
  // Completar un gecko ES llegar al tope de la fase 3: son el mismo número por
  // definición. El backend lo deriva (`PHASE_BOUNDS[3]`), pero notification.types.ts
  // lo tiene hardcodeado aparte y ya se desincronizó una vez.
  const tope = () => {
    const bounds = phaseBounds(backend);
    return bounds ? Number(bounds.replace(/[[\]]/g, '').split(',').pop()) : NaN;
  };

  const notifTypes = import.meta.glob(
    '../../../backend/src/modules/notifications/domain/notification.types.ts',
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>;

  it('el GECKO_SPAN de las notificaciones coincide con el tope de fase', () => {
    const src = raw(notifTypes);
    const m = src.match(/GECKO_SPAN\s*=\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(tope());
  });

  it('el GECKO_SPAN de la web coincide con el tope de fase', () => {
    const m = web.match(/GECKO_SPAN\s*=\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(tope());
  });

  it.runIf(movil)('el GECKO_SPAN del móvil coincide con el tope de fase', () => {
    const m = movil.match(/GECKO_SPAN\s*=\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(tope());
  });
});
