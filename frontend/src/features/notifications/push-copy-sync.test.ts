// Guardia anti-drift: el catálogo de copys del PUSH del backend
// (backend/.../domain/push-copy.ts) DEBE estar generado desde catalog.ts.
// Si alguien edita catalog.ts y no regenera, este test falla en CI.
//   Arreglar:  cd frontend && npm run gen:push-copy
//
// Lee el archivo del backend con un import `?raw` de Vite (string), así el test
// no depende de los tipos de node (tsconfig.app solo trae vite/client).
import { describe, it, expect } from 'vitest';
import backendPushCopy from '../../../../backend/src/modules/notifications/domain/push-copy.ts?raw';
import { ES_CATALOG } from './catalog';
import { generatePushCopySource } from './push-copy-codegen';

const norm = (s: string) => s.replace(/\r\n/g, '\n');

describe('push-copy: fuente de verdad única', () => {
  it('backend push-copy.ts está generado desde catalog.ts (sin drift)', () => {
    const expected = generatePushCopySource(ES_CATALOG);
    expect(norm(backendPushCopy)).toBe(norm(expected));
  });
});
