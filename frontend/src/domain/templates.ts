import type { Item, Weekday } from './types';

// Plantillas de un toque para el empty state de Rutinas (§6.1).
// Sueltan bloques ya armados y editables; NUNCA un formulario vacío.

export interface TemplateBlock {
  text: string;
  startTime?: string;
  days?: Weekday[];
  tag?: string;
}

export interface Template {
  id: string;
  title: string;
  emoji: string;
  blocks: TemplateBlock[];
}

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5];

export const TEMPLATES: Template[] = [
  {
    id: 'morning',
    title: 'Mañana productiva',
    emoji: '🌅',
    blocks: [
      { text: 'Tomar agua', startTime: '06:30', tag: 'salud' },
      { text: 'Estirar 5 min', startTime: '06:45', tag: 'salud' },
      { text: 'Revisar el plan del día', startTime: '07:30', tag: 'foco' },
      { text: 'Desayunar sin pantalla', startTime: '08:00' },
    ],
  },
  {
    id: 'after-work',
    title: 'Después del trabajo',
    emoji: '🌆',
    blocks: [
      { text: 'Caminar 20 min', tag: 'salud' },
      { text: 'Cocinar algo rico', startTime: '19:00' },
      { text: 'Leer 10 páginas', tag: 'mente' },
    ],
  },
  {
    id: 'gym',
    title: 'Semana de gym',
    emoji: '💪',
    blocks: [
      { text: 'Ir al gym', startTime: '18:00', days: WEEKDAYS, tag: 'salud' },
      { text: 'Preparar la maleta', startTime: '17:30', days: WEEKDAYS },
    ],
  },
];

export function blocksToItems(
  blocks: TemplateBlock[],
  startOrder: number,
): Omit<Item, 'id' | 'createdAt'>[] {
  return blocks.map((b, i) => ({
    text: b.text,
    startTime: b.startTime,
    days: b.days,
    tag: b.tag,
    isHabit: false,
    order: startOrder + i,
    archived: false,
  }));
}
