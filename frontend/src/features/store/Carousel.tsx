import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

// Carrusel: UNA tarjeta a la vez, se pasa con swipe (táctil), ARRASTRE con el
// mouse, o con los puntos. Mismo componente en la tienda y en el modal de color,
// para que se vea idéntico en los dos lados y en cualquier pantalla.
export function Carousel({ slides, ariaLabel }: { slides: ReactNode[]; ariaLabel?: string }) {
  const [activo, setActivo] = useState(0);
  const pistaRef = useRef<HTMLDivElement>(null);
  // Estado del arrastre con mouse/puntero (para desktop, donde no hay swipe).
  const drag = useRef<{ startX: number; startLeft: number; moved: boolean } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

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

  // --- Arrastre con mouse: en desktop no hay gesto de swipe. Se agarra la pista
  // y se mueve; al soltar, el scroll-snap del navegador acomoda a la más cercana.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Solo mouse/lápiz: el táctil ya scrollea nativo (dejarlo, o pelearíamos con él).
    if (e.pointerType === 'touch') return;
    const pista = pistaRef.current;
    if (!pista) return;
    drag.current = { startX: e.clientX, startLeft: pista.scrollLeft, moved: false };
    setArrastrando(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const pista = pistaRef.current;
    if (!d || !pista) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 3) d.moved = true;
    pista.scrollLeft = d.startLeft - dx;
  };

  const finArrastre = () => {
    if (!drag.current) return;
    drag.current = null;
    setArrastrando(false);
    // Ajustar a la tarjeta más cercana (el snap CSS no dispara tras setear scrollLeft a mano).
    const pista = pistaRef.current;
    if (pista) irA(Math.round(pista.scrollLeft / pista.clientWidth));
  };

  return (
    <div className="crsl">
      <div
        className={`crsl-track ${arrastrando ? 'is-dragging' : ''}`}
        ref={pistaRef}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finArrastre}
        onPointerLeave={finArrastre}
        aria-label={ariaLabel}
      >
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
