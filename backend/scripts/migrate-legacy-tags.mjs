// Migración one-time IDEMPOTENTE: item.tag legado (+ #hashtags de texto) →
// modelo nuevo (tabla tags + item_tags). Por usuario. NO toca/borra item.tag.
//
// Reglas:
//   · "salud #aa" → "salud" (OPCIÓN A: primer token, se descarta el typo).
//   · Color fijo por tag, primer libre de la paleta (determinista).
//   · Tope 5 por usuario: si sobran, se quedan los más frecuentes y se LOGUEAN
//     los descartados (nunca en silencio).
//   · Re-correr no duplica (tags por nombre existente; item_tags skipDuplicates).
//
// Correr:  DATABASE_URL='mysql://recallyah:recallyah@localhost:3306/recallyah' \
//          node scripts/migrate-legacy-tags.mjs
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Paleta de 5 (debe coincidir con TAG_PALETTE del front, en el MISMO orden).
const TAG_PALETTE = ['#f4a6b6', '#9fd9bf', '#f7c293', '#a8cdf0', '#c4b3ee'];

const normalizeTagName = (raw) =>
  raw.trim().replace(/^#+/, '').trim().toLowerCase();

// Primer token del campo legado: "salud #aa" → "salud" (Opción A).
const firstToken = (raw) => raw.trim().split(/\s+/)[0] ?? '';

// #hashtags del texto (sin #, minúsculas, dedup).
function extractTags(text) {
  const out = new Set();
  const m = text.match(/(^|\s)#([\p{L}\d_-]+)/gu);
  if (m) for (const x of m) out.add(x.trim().replace(/^#/, '').toLowerCase());
  return [...out];
}

async function run() {
  const users = await prisma.user.findMany({ select: { id: true, email: true } });
  let touched = 0;

  for (const u of users) {
    const items = await prisma.item.findMany({
      where: { userId: u.id },
      select: { id: true, tag: true, text: true },
    });

    // nombres legados por item + frecuencia (cuántos items usan cada nombre)
    const itemNames = new Map();
    const freq = new Map();
    for (const it of items) {
      const names = new Set();
      if (it.tag) {
        const n = normalizeTagName(firstToken(it.tag));
        if (n) names.add(n);
      }
      for (const t of extractTags(it.text ?? '')) names.add(t);
      if (names.size) {
        itemNames.set(it.id, names);
        for (const n of names) freq.set(n, (freq.get(n) ?? 0) + 1);
      }
    }
    if (freq.size === 0) continue; // sin tags legados

    const existing = await prisma.tag.findMany({ where: { userId: u.id } });
    const byName = new Map(existing.map((t) => [t.name, t]));
    const usedColors = new Set(existing.map((t) => t.color));

    // candidatos nuevos, por frecuencia desc, nombre asc (determinista)
    const candidates = [...freq.entries()]
      .filter(([n]) => !byName.has(n))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([n]) => n);

    const slots = Math.max(0, 5 - existing.length);
    const toCreate = candidates.slice(0, slots);
    const dropped = candidates.slice(slots);
    if (dropped.length) {
      console.log(`  [DROP] ${u.email}: tope 5 alcanzado, descartados: ${dropped.join(', ')}`);
    }

    for (const name of toCreate) {
      const color = TAG_PALETTE.find((c) => !usedColors.has(c));
      if (!color) {
        console.log(`  [DROP] ${u.email}: sin color libre para "${name}"`);
        continue;
      }
      const tag = await prisma.tag.create({ data: { userId: u.id, name, color } });
      byName.set(name, tag);
      usedColors.add(color);
    }

    // enlazar item_tags (idempotente vía skipDuplicates en la PK compuesta)
    let links = 0;
    for (const [itemId, names] of itemNames) {
      const rows = [...names]
        .map((n) => byName.get(n))
        .filter(Boolean)
        .map((t) => ({ itemId, tagId: t.id }));
      if (rows.length) {
        const r = await prisma.itemTag.createMany({ data: rows, skipDuplicates: true });
        links += r.count;
      }
    }
    touched++;
    console.log(
      `  ${u.email}: tags creados=${toCreate.length} (${toCreate.join(', ') || '—'}), item_tags nuevos=${links}`,
    );
  }

  console.log(`\nListo. Usuarios con datos legados migrados: ${touched}.`);
}

run()
  .catch((e) => {
    console.error('Migración falló:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
