import { useEffect, useState } from 'react';

// Hook genérico para media queries (p. ej. distinguir escritorio de móvil en JS,
// no solo en CSS). Se sincroniza con los cambios de tamaño/orientación.
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}
