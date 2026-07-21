import { useRef, useState, type ReactNode } from 'react';

// Carrusel: UNA tarjeta a la vez, se pasa con swipe o con los puntos (sin
// flechas). Mismo componente en la tienda y en el modal de color, para que se
// vea idéntico en los dos lados y en cualquier pantalla.
export function Carousel({ slides, ariaLabel }: { slides: ReactNode[]; ariaLabel?: string }) {
  const [activo, setActivo] = useState(0);
  const pistaRef = useRef<HTMLDivElement>(null);

  const irA = (i: number) => {
    const n = Math.max(0, Math.min(slides.length - 1, i));
    setActivo(n);
    const pista = pistaRef.current;
    if (pista) pista.scrollTo({ left: n * pista.clientWidth, behavior: 'smooth' });
  };

  // Al pasar con swipe manda el snap del navegador; acá solo seguimos el punto.
  const onScroll = () => {
    const pista = pistaRef.current;
    if (!pista) return;
    const i = Math.round(pista.scrollLeft / pista.clientWidth);
    if (i !== activo) setActivo(i);
  };

  return (
    <div className="crsl">
      <div className="crsl-track" ref={pistaRef} onScroll={onScroll} aria-label={ariaLabel}>
        {slides.map((s, i) => (
          <div className="crsl-slide" key={i}>
            {s}
          </div>
        ))}
      </div>

      <div className="crsl-dots" role="tablist" aria-label={ariaLabel}>
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === activo}
            className={`crsl-dot ${i === activo ? 'on' : ''}`}
            onClick={() => irA(i)}
            aria-label={`Ir a ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
