import type { Weekday } from './types';

// Plantillas de un toque para el empty state de Rutinas (§6.1).
// Sueltan bloques ya armados y editables; NUNCA un formulario vacío.
//
// `title` y `blocks[].text` son CLAVES de traducción (igual que la app): se
// resuelven con t() al mostrarlas o al aplicar la plantilla. `tag` es el nombre
// real de la etiqueta (dato, no se traduce).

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
    title: 'habits.templates.morning.titulo',
    emoji: '🌅',
    blocks: [
      { text: 'habits.templates.morning.bloques.agua', startTime: '06:30', tag: 'salud' },
      { text: 'habits.templates.morning.bloques.estirar', startTime: '06:45', tag: 'salud' },
      { text: 'habits.templates.morning.bloques.plan', startTime: '07:30', tag: 'foco' },
      { text: 'habits.templates.morning.bloques.desayuno', startTime: '08:00' },
    ],
  },
  {
    id: 'after-work',
    title: 'habits.templates.afterWork.titulo',
    emoji: '🌆',
    blocks: [
      { text: 'habits.templates.afterWork.bloques.caminar', tag: 'salud' },
      { text: 'habits.templates.afterWork.bloques.cocinar', startTime: '19:00' },
      { text: 'habits.templates.afterWork.bloques.leer', tag: 'mente' },
    ],
  },
  {
    id: 'gym',
    title: 'habits.templates.gym.titulo',
    emoji: '💪',
    blocks: [
      { text: 'habits.templates.gym.bloques.ir', startTime: '18:00', days: WEEKDAYS, tag: 'salud' },
      { text: 'habits.templates.gym.bloques.maleta', startTime: '17:30', days: WEEKDAYS },
    ],
  },
];
