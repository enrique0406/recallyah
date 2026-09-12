// Filtro de nombres indebidos para ligas privadas (y, a futuro, alias de
// usuario). El usuario PUEDE inventar el nombre que quiera; solo se rechaza si
// el algoritmo detecta contenido sexual/insultante.
//
// IMPORTANTE: esto es el primer filtro del cliente para dar feedback inmediato
// sin ir al servidor. El backend debe aplicar EL MISMO criterio como fuente de
// verdad (un cliente modificado podría saltárselo). Ver `docs`/mensaje a José.

// Normaliza para atrapar variantes: minúsculas, sin acentos, leetspeak común
// (4→a, 3→e, 1→i, 0→o, 5→s, 7→t, @→a, $→s) y sin separadores, de modo que
// "p.u.t@" o "s3x0" colapsen al término base.
function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[4@]/g, "a")
    .replace(/[3]/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[5$]/g, "s")
    .replace(/[7]/g, "t")
    .replace(/[^a-z]/g, "");
}

// Lista base (es/en). No pretende ser exhaustiva; cubre lo evidente. Se hace
// match por SUBcadena sobre el texto normalizado, así que atrapa el término
// aunque venga embebido o disfrazado.
const BANNED: readonly string[] = [
  // Español
  "puta", "puto", "puton", "putita", "perra", "zorra", "cabron", "cabrona",
  "pendejo", "pendeja", "mierda", "coño", "cono", "verga", "polla", "pija",
  "concha", "chocha", "chingar", "chinga", "culiao", "culero", "maricon",
  "marica", "joto", "pito", "pene", "vagina", "tetas", "culo", "sexo",
  "sexso", "porno", "pornografia", "violar", "violacion", "pedofilo", "pedofilia",
  "nazi", "hitler",
  // Inglés
  "fuck", "fuk", "shit", "bitch", "cunt", "dick", "cock", "pussy", "porn",
  "sex", "sexy", "boobs", "tits", "asshole", "whore", "slut", "rape", "rapist",
  "pedo", "pedophile", "nigger", "faggot", "retard",
];

export function isNameAllowed(raw: string): boolean {
  const n = normalize(raw);
  if (!n) return false; // vacío tras normalizar (solo símbolos) → no vale
  return !BANNED.some((bad) => n.includes(bad));
}
