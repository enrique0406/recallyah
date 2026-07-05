// Regenera backend/.../domain/push-copy.ts desde el catálogo del frontend
// (fuente de verdad única). Correr:  cd frontend && npm run gen:push-copy
// Con --check no escribe: sale 1 si el backend quedó desactualizado (para CI).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ES_CATALOG } from '../src/features/notifications/catalog';
import { generatePushCopySource } from '../src/features/notifications/push-copy-codegen';

const here = dirname(fileURLToPath(import.meta.url));
// frontend/scripts → repo root → backend/...
const BACKEND_PATH = join(
  here,
  '..',
  '..',
  'backend',
  'src',
  'modules',
  'notifications',
  'domain',
  'push-copy.ts',
);

const norm = (s: string) => s.replace(/\r\n/g, '\n');

function main(): void {
  const expected = generatePushCopySource(ES_CATALOG);
  const check = process.argv.includes('--check');
  const current = existsSync(BACKEND_PATH) ? readFileSync(BACKEND_PATH, 'utf8') : '';

  if (check) {
    if (norm(current) !== norm(expected)) {
      console.error(
        '✗ backend push-copy.ts está desactualizado respecto de catalog.ts.\n' +
          '  Corré: cd frontend && npm run gen:push-copy',
      );
      process.exit(1);
    }
    console.log('✓ push-copy.ts en sync con catalog.ts');
    return;
  }

  writeFileSync(BACKEND_PATH, expected, 'utf8');
  console.log(`✓ push-copy.ts regenerado desde catalog.ts (${BACKEND_PATH})`);
}

// Solo corre main() si se ejecuta directamente (no al importarlo desde el test).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
