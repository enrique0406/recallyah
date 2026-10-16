export interface CompletionEntity {
  id: string;
  userId: string;
  itemId: string;
  day: string; // "YYYY-MM-DD"
  count: number; // veces hechas ese día
  completedAt: Date | null; // momento de la primera marca (null en filas viejas)
  timerEndsAt: Date | null; // cronómetro en curso; null = no hay sesión
}

export type ToggleStatus = 'on' | 'off';

export interface ToggleResult {
  status: ToggleStatus;
  completion: CompletionEntity | null; // presente si quedó 'on'
}

// Lo que devuelve la API al marcar/desmarcar: el resultado más el estado del gecko
// YA recalculado. Los clientes de hoy descartan el body (calculan los puntos en local
// para no esperar al snapshot), pero mandarlo los deja converger sin esperar el
// refetch, y le da a la futura tienda de monedas un valor autoritativo por respuesta.
export interface ToggleResultWithPoints extends ToggleResult {
  puntos: number;
  fase: number;
  /** Geckoins acreditadas por este completado (0 si no correspondía). */
  monedas?: number;
  /** Cofres NUEVOS ganados con este completado (rutinas). */
  cofres?: { id: string; kind: 'comun' | 'morado' }[];
}
