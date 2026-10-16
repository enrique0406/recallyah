import type { GymMuscleGroup, GymQuestionType } from '@prisma/client';

// Lo que recibe cada gym nuevo. Se COPIA al gym (no es un catálogo global
// compartido) para que cada uno pueda editar, borrar o renombrar a su gusto sin
// afectar a los demás.

export const DEFAULT_EXERCISES: ReadonlyArray<{ name: string; muscleGroup: GymMuscleGroup }> = [
  { name: 'Press de banca', muscleGroup: 'CHEST' },
  { name: 'Press inclinado con mancuernas', muscleGroup: 'CHEST' },
  { name: 'Aperturas con mancuernas', muscleGroup: 'CHEST' },
  { name: 'Flexiones de pecho', muscleGroup: 'CHEST' },
  { name: 'Cruce de poleas', muscleGroup: 'CHEST' },
  { name: 'Jalón al pecho', muscleGroup: 'BACK' },
  { name: 'Remo con barra', muscleGroup: 'BACK' },
  { name: 'Remo con mancuerna', muscleGroup: 'BACK' },
  { name: 'Remo en polea baja', muscleGroup: 'BACK' },
  { name: 'Dominadas', muscleGroup: 'BACK' },
  { name: 'Peso muerto', muscleGroup: 'BACK' },
  { name: 'Sentadilla', muscleGroup: 'LEGS' },
  { name: 'Prensa de pierna', muscleGroup: 'LEGS' },
  { name: 'Zancadas', muscleGroup: 'LEGS' },
  { name: 'Extensión de cuádriceps', muscleGroup: 'LEGS' },
  { name: 'Curl femoral', muscleGroup: 'LEGS' },
  { name: 'Elevación de talones', muscleGroup: 'LEGS' },
  { name: 'Hip thrust', muscleGroup: 'LEGS' },
  { name: 'Press militar', muscleGroup: 'SHOULDERS' },
  { name: 'Elevaciones laterales', muscleGroup: 'SHOULDERS' },
  { name: 'Elevaciones frontales', muscleGroup: 'SHOULDERS' },
  { name: 'Pájaros (deltoide posterior)', muscleGroup: 'SHOULDERS' },
  { name: 'Curl de bíceps con barra', muscleGroup: 'ARMS' },
  { name: 'Curl martillo', muscleGroup: 'ARMS' },
  { name: 'Extensión de tríceps en polea', muscleGroup: 'ARMS' },
  { name: 'Fondos en banco', muscleGroup: 'ARMS' },
  { name: 'Press francés', muscleGroup: 'ARMS' },
  { name: 'Abdominales (crunch)', muscleGroup: 'CORE' },
  { name: 'Plancha', muscleGroup: 'CORE' },
  { name: 'Elevación de piernas', muscleGroup: 'CORE' },
  { name: 'Giros rusos', muscleGroup: 'CORE' },
  { name: 'Caminadora', muscleGroup: 'CARDIO' },
  { name: 'Bicicleta estática', muscleGroup: 'CARDIO' },
  { name: 'Elíptica', muscleGroup: 'CARDIO' },
  { name: 'Remo (máquina)', muscleGroup: 'CARDIO' },
  { name: 'Saltar la cuerda', muscleGroup: 'CARDIO' },
];

export const DEFAULT_QUESTIONS: ReadonlyArray<{
  text: string;
  type: GymQuestionType;
  options?: string[];
}> = [
  {
    text: '¿Cuál es su objetivo?',
    type: 'CHOICE',
    options: ['Bajar de peso', 'Ganar músculo', 'Salud general', 'Otro'],
  },
  { text: '¿Cuánta experiencia tiene entrenando?', type: 'CHOICE', options: ['Nunca', 'Algo', 'Mucha'] },
  { text: '¿Cuántos días por semana puede venir?', type: 'NUMBER' },
  { text: 'Lesiones o molestias a tener en cuenta', type: 'TEXT' },
  { text: 'Observaciones', type: 'TEXT' },
];
