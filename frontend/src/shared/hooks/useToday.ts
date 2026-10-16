import { useEffect, useState } from 'react';
import { todayKey } from '@/domain/dates';

// "Hoy" (YYYY-MM-DD local) que se actualiza SOLO al pasar la medianoche. Gemelo
// del useToday del móvil: timer a la próxima medianoche y, por si el navegador
// congeló el timer con la pestaña en segundo plano, se vuelve a mirar al regresar.
export function useToday(): string {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const check = () => setToday((prev) => (prev === todayKey() ? prev : todayKey()));
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(check, midnight.getTime() - Date.now() + 1000);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [today]);

  return today;
}
