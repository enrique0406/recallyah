import type { Note } from "@recallyah/schemas";
import i18n from "../i18n/config";

// Helpers de notas (portados de noteHelpers del web). El body puede venir como
// HTML (notas creadas en la web con TipTap) o texto plano (móvil): las funciones
// lo normalizan a líneas de texto.

// Paleta para el puntito/firma de color (sin blanco para que se vea).
export const NOTE_COLORS = [
  "#ef4444",
  "#22c55e",
  "#f59e42",
  "#7c3aed",
  "#14b8a6",
  "#64748b",
  "#ec4899",
  "#eab308",
  "#22334a",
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
    .replace(/^#+\s*/, "")
    .replace(/^[-*]\s+/, "")
    .replace(/^\[[ xX]?\]\s*/, "")
    .replace(/\*\*/g, "")
    .trim();
}

// Líneas de texto plano del body (HTML de TipTap o texto plano).
export function bodyLines(body: string): string[] {
  if (/^\s*</.test(body)) {
    const text = body
      .replace(/<\/(p|h1|h2|h3|li|div|br)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
    return text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return body
    .split("\n")
    .map(stripMd)
    .filter((l) => l.length > 0);
}

// Texto plano completo del body (para editar en móvil una nota que vino en HTML).
export function bodyToText(body: string): string {
  return /^\s*</.test(body) ? bodyLines(body).join("\n") : body;
}

export function deriveTitle(body: string): string {
  return bodyLines(body)[0] || i18n.t("tabs.nota.nuevaNota");
}

export function derivePreview(body: string): string {
  return bodyLines(body).slice(1).join("  ") || i18n.t("tabs.nota.sinTextoAdicional");
}

// #hashtags dentro de un texto.
export function extractTags(text: string): string[] {
  const out = new Set<string>();
  const matches = text.match(/(^|\s)#([\p{L}\d_-]+)/gu);
  if (matches) for (const m of matches) out.add(m.trim().replace(/^#/, "").toLowerCase());
  return [...out];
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
  if (bodyLines(n.body).join(" ").toLowerCase().includes(needle)) return true;
  return tagsOf(n).some((tag) => tag.includes(needle));
}

// Tiempo relativo en español, sin Intl (Hermes no trae RelativeTimeFormat).
export function relTime(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return i18n.t("tabs.notas.relTime.ahora");
  const m = Math.round(abs / 60);
  if (m < 60) return i18n.t("tabs.notas.relTime.minutos", { count: m });
  const h = Math.round(abs / 3600);
  if (h < 24) return i18n.t("tabs.notas.relTime.horas", { count: h });
  const day = Math.round(abs / 86400);
  if (day === 1) return i18n.t("common.ayer");
  if (day < 30) return i18n.t("tabs.notas.relTime.dias", { count: day });
  const mo = Math.round(abs / 2592000);
  return i18n.t("tabs.notas.relTime.meses", { count: mo });
}

export type NoteGroupKey = "today" | "week" | "earlier";

export function groupOf(iso: string): NoteGroupKey {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "today";
  if ((now.getTime() - d.getTime()) / 86400000 < 7) return "week";
  return "earlier";
}

