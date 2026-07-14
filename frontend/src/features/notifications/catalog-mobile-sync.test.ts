// Guardia anti-drift #2: la copia del catálogo que vive en el MÓVIL.
//
// `catalog.ts` está duplicado entre la web (fuente de verdad, de donde se genera el
// push-copy del backend) y el móvil, que es otro repo (`recallyah-mono`). El test de
// drift que ya existía (push-copy-sync.test.ts) NO ve esa copia: alguien podía editar
// el copy acá, regenerar el backend, y dejar al móvil diciendo otra cosa — sin que
// nada fallara.
//
// Este test compara las dos copias. Como el móvil vive en otro repo, se resuelve con
// `import.meta.glob`, que devuelve {} si el repo no está al lado en vez de romper:
// así el test no revienta en un CI donde solo se clonó este repo (ahí simplemente no
// hay nada que comparar, y se avisa).
//
// El arreglo de fondo (un solo catálogo compartido) exige unificar los repos. Hasta
// entonces, esto es lo que evita que el gecko diga una cosa en la web y otra en el
// celular.
import { describe, it, expect } from 'vitest';

const MOBILE_PATH = '../../../../../recallyah-mono/apps/mobile/src/features/notifications/catalog.ts';

const copiaMovil = import.meta.glob(
  '../../../../../recallyah-mono/apps/mobile/src/features/notifications/catalog.ts',
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const local = import.meta.glob('./catalog.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const norm = (s: string) => s.replace(/\r\n/g, '\n').trim();

describe('catalog: la copia del móvil no puede driftar', () => {
  const movil = Object.values(copiaMovil)[0];
  const web = Object.values(local)[0];

  it.runIf(movil)('el catalog.ts del móvil es idéntico al de la web', () => {
    expect(norm(movil)).toBe(norm(web));
  });

  it.skipIf(movil)(`no se encontró el repo del móvil (${MOBILE_PATH}): sin comparar`, () => {
    // Marcador explícito: si este test aparece como "skipped" en CI, es porque el
    // repo del móvil no está clonado al lado — no porque el catálogo esté bien.
    expect(true).toBe(true);
  });
});
