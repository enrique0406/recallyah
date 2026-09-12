// Nombres simples (masculinos y femeninos) para los bots. Están curados y son
// limpios, así que NO pasan por el filtro de moderación (ese es para los nombres
// que inventa el usuario). Se eligen sin repetir dentro de un mismo lote para
// que, si un grupo se llena con 14 bots, cada uno tenga un nombre distinto.
export const BOT_NAMES: readonly string[] = [
  'Mateo',
  'Valeria',
  'Lucas',
  'Sofía',
  'Diego',
  'Camila',
  'Tomás',
  'Martina',
  'Bruno',
  'Julia',
  'Nicolás',
  'Renata',
  'Emilia',
  'Andrés',
  'Paula',
  'Iván',
  'Lucía',
  'Gabriel',
  'Antonia',
  'Facundo',
  'Isabela',
  'Joaquín',
  'Regina',
  'Samuel',
  'Ariana',
  'Benjamín',
  'Daniela',
  'Thiago',
  'Victoria',
  'Simón',
];

// Devuelve `count` nombres. Sin repetir mientras alcance el pool; si se piden
// más nombres que los disponibles, recicla agregando un sufijo numérico para no
// repetir el nombre exacto.
export function pickBotNames(count: number, random: () => number = Math.random): string[] {
  const pool = [...BOT_NAMES];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    if (pool.length > 0) {
      const idx = Math.floor(random() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    } else {
      const base = BOT_NAMES[Math.floor(random() * BOT_NAMES.length)];
      out.push(`${base} ${i + 1}`);
    }
  }
  return out;
}
