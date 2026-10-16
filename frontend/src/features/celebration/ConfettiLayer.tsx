import type { CSSProperties } from 'react';
import { CONFETTI_MS, useConfetti } from './confetti';

// Capa de confeti: arriba de todo y sin interceptar toques.
export default function ConfettiLayer() {
  const rafagas = useConfetti((s) => s.rafagas);
  if (rafagas.length === 0) return null;
  return (
    <div className="confetti-layer" aria-hidden="true">
      {rafagas.map((r) => (
        <div key={r.id} className="confetti-burst">
          {r.piezas.map((p, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={
                {
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                  '--rot': `${p.rot}deg`,
                  width: p.w,
                  height: p.h,
                  background: p.color,
                  animationDuration: `${CONFETTI_MS}ms`,
                  animationDelay: `${p.delay}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ))}
    </div>
  );
}
