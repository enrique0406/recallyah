import { randomInt } from 'node:crypto';

// Contraseña inicial fácil de dictar o mandar por mensaje: dos palabras cortas y
// tres cifras ("SolMango482"). Sin letras que se confunden (l/I, O/0).
const WORDS = [
  'Sol', 'Luna', 'Mar', 'Rio', 'Mango', 'Limon', 'Cielo', 'Nube', 'Pino', 'Roble',
  'Cafe', 'Miel', 'Fuego', 'Tigre', 'Puma', 'Lobo', 'Delfin', 'Tucan', 'Coral', 'Arena',
  'Trigo', 'Maiz', 'Cacao', 'Fresa', 'Papaya', 'Sandia', 'Melon', 'Uva', 'Palma', 'Brisa',
  'Monte', 'Valle', 'Isla', 'Playa', 'Rayo', 'Trueno', 'Aguila', 'Halcon', 'Jaguar', 'Colibri',
];

export function easyPassword(): string {
  const a = WORDS[randomInt(WORDS.length)];
  let b = WORDS[randomInt(WORDS.length)];
  while (b === a) b = WORDS[randomInt(WORDS.length)];
  return `${a}${b}${String(randomInt(100, 1000))}`;
}
