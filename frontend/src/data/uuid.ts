// Genera un UUID v4.
//
// `crypto.randomUUID()` SOLO existe en "secure context" (HTTPS o localhost). Al
// abrir la app desde otro dispositivo de la LAN por http://<ip>:5173 NO hay
// secure context y `crypto.randomUUID` es undefined: llamarlo tira y el alta
// optimista (items/tags) fallaba en silencio ("no pasa nada"). `getRandomValues`
// sí está disponible por HTTP, así que lo usamos como fuente de aleatoriedad y
// caemos a Math.random solo como último recurso.
export function newUuid(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();

  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // versión 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return (
    hex.slice(0, 4).join('') +
    '-' +
    hex.slice(4, 6).join('') +
    '-' +
    hex.slice(6, 8).join('') +
    '-' +
    hex.slice(8, 10).join('') +
    '-' +
    hex.slice(10, 16).join('')
  );
}
