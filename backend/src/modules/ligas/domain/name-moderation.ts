// Moderación de nombres que inventa el usuario (ligas privadas y, a futuro,
// alias públicos). Es la FUENTE DE VERDAD: el cliente hace el mismo chequeo para
// dar feedback inmediato, pero acá se valida de nuevo porque un cliente
// modificado podría saltárselo. Mantener sincronizada con la lista del móvil
// (`apps/mobile/src/features/ligas/nameFilter.ts`).

// Normaliza para atrapar variantes: minúsculas, sin acentos, leetspeak común
// (4→a, 3→e, 1→i, 0→o, 5→s, 7→t, @→a, $→s) y sin separadores, de modo que
// "p.u.t@" o "s3x0" colapsen al término base.
function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[4@]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/[^a-z]/g, '');
}

const BANNED: readonly string[] = [
  // Español
  'puta', 'puto', 'puton', 'putita', 'perra', 'zorra', 'cabron', 'cabrona',
  'pendejo', 'pendeja', 'mierda', 'cono', 'verga', 'polla', 'pija',
  'concha', 'chocha', 'chingar', 'chinga', 'culiao', 'culero', 'maricon',
  'marica', 'joto', 'pito', 'pene', 'vagina', 'tetas', 'culo', 'sexo',
  'sexso', 'porno', 'pornografia', 'violar', 'violacion', 'pedofilo', 'pedofilia',
  'nazi', 'hitler',
  // Inglés
  'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'porn',
  'sex', 'sexy', 'boobs', 'tits', 'asshole', 'whore', 'slut', 'rape', 'rapist',
  'pedo', 'pedophile', 'nigger', 'faggot', 'retard',
];

// true si el nombre es aceptable (no vacío tras normalizar y sin términos vetados).
export function isCleanName(raw: string): boolean {
  const n = normalize(raw);
  if (!n) return false;
  return !BANNED.some((bad) => n.includes(bad));
}
