import type { Note } from '@/domain/types';
import { extractTags } from '@/domain/tags';
import i18n, { intlLocale } from '@/i18n/appI18n';

// Helpers de notas compartidos por NotesScreen, NoteDetailScreen y Calendar.
// (Antes estaban DUPLICADOS literalmente en varias pantallas.)

// Paleta para el puntito/firma de color (sin blanco para que se vea).
export const NOTE_COLORS = [
  '#ef4444',
  '#22c55e',
  '#f59e42',
  '#7c3aed',
  '#14b8a6',
  '#64748b',
  '#ec4899',
  '#eab308',
  '#22334a',
];

// Color estable derivado del id (hash FNV-1a).
export function noteColor(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return NOTE_COLORS[(h >>> 0) % NOTE_COLORS.length];
}

function stripMd(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^[-*]\s+/, '')
    .replace(/^\[[ xX]?\]\s*/, '')
    .replace(/\*\*/g, '')
    .trim();
}

// Líneas de texto plano del body (sirve para HTML de TipTap o markdown-lite).
export function bodyLines(body: string): string[] {
  if (/^\s*</.test(body)) {
    const text = body
      .replace(/<\/(p|h1|h2|h3|li|div|br)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return body.split('\n').map(stripMd).filter((l) => l.length > 0);
}

export function deriveTitle(body: string): string {
  return bodyLines(body)[0] || i18n.t('tabs.nota.nuevaNota');
}

export function derivePreview(body: string): string {
  return bodyLines(body).slice(1).join('  ') || i18n.t('tabs.nota.sinTextoAdicional');
}

// Tags de una nota: el campo tag + los #hashtags del cuerpo.
export function tagsOf(n: Note): string[] {
  const s = new Set<string>();
  if (n.tag) s.add(n.tag.toLowerCase());
  extractTags(n.body).forEach((t) => s.add(t));
  return [...s];
}

// ¿La nota coincide con la búsqueda? (texto del cuerpo o tags)
export function matchesQuery(n: Note, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (bodyLines(n.body).join(' ').toLowerCase().includes(needle)) return true;
  return tagsOf(n).some((t) => t.includes(needle));
}

// Tiempo relativo en el idioma activo ("ahora", "hace 5 min", "ayer"…).
export function relTime(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' });
  if (Math.abs(s) < 60) return i18n.t('tabs.notas.relTime.ahora');
  const m = Math.round(s / 60);
  if (Math.abs(m) < 60) return rtf.format(-m, 'minute');
  const h = Math.round(s / 3600);
  if (Math.abs(h) < 24) return rtf.format(-h, 'hour');
  const day = Math.round(s / 86400);
  if (Math.abs(day) < 30) return rtf.format(-day, 'day');
  return rtf.format(-Math.round(s / 2592000), 'month');
}

export type NoteGroupKey = 'today' | 'week' | 'earlier';

export function groupOf(iso: string): NoteGroupKey {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'today';
  if ((now.getTime() - d.getTime()) / 86400000 < 7) return 'week';
  return 'earlier';
}

// Clave de traducción del título de cada grupo.
export const NOTE_GROUP_LABEL_KEY: Record<NoteGroupKey, string> = {
  today: 'tabs.notas.grupos.today',
  week: 'tabs.notas.grupos.week',
  earlier: 'tabs.notas.grupos.earlier',
};
