import { useState } from 'react';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { useCoins } from './useCoins';

// Tarjeta de las monedas del día CERRADO. Aparece al día siguiente, una sola vez.
//
// Es un overlay y no un cartel dentro de una pantalla: el usuario tiene que verla
// entre a la sección que entre, y es el único momento en que la app le pide algo
// antes de dejarlo seguir.
export default function DailyRewardCard() {
  const { pending, aceptar, duplicar, listo } = useCoins();
  const [ocupado, setOcupado] = useState(false);
  // Cerrada a mano: se guarda en memoria, no en disco. Si el usuario recarga la
  // página vuelve a verla, y está bien — no cobrar es perder monedas ganadas.
  const [cerrada, setCerrada] = useState(false);

  // No hay nada que mostrar si: no cargó, no hay día cerrado, ya se cobró, o el día
  // se falló entero (cobrable 0). De un día en cero no vale la pena hacer ceremonia.
  if (!listo || cerrada || !pending.day || pending.cobrado || pending.cobrable <= 0) {
    return null;
  }

  const correr = async (fn: () => Promise<void>) => {
    if (ocupado) return; // el servidor es idempotente, pero no hace falta martillarlo
    setOcupado(true);
    try {
      await fn();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="reward-backdrop" role="dialog" aria-modal="true" aria-label="Monedas del día">
      <div className="reward-card">
        <img className="reward-card__coin" src={geckcoinImg} alt="" aria-hidden="true" />

        <div className="reward-card__eyebrow">Ayer cumpliste</div>
        <div className="reward-card__amount">
          {pending.cobrable}
          <span className="reward-card__unit">geckcoin</span>
        </div>
        <div className="reward-card__detail">
          {pending.cumplidos} de {pending.programados}{' '}
          {pending.programados === 1 ? 'evento' : 'eventos'}
        </div>

        <button
          type="button"
          className="btn-primary reward-card__accept"
          onClick={() => void correr(aceptar)}
          disabled={ocupado}
        >
          Aceptar {pending.cobrable}
        </button>

        {/* Solo si el backend lo habilita (ADS_ENABLED). Con la bandera apagada,
            `puedeDuplicar` viene false y el botón no existe: no tiene sentido
            ofrecer un x2 que el servidor va a rechazar con 403. */}
        {pending.puedeDuplicar && (
          <button
            type="button"
            className="btn-ghost reward-card__x2"
            onClick={() => void correr(duplicar)}
            disabled={ocupado}
          >
            Ver anuncio y llevar ×2
          </button>
        )}

        <button
          type="button"
          className="reward-card__later"
          onClick={() => setCerrada(true)}
          disabled={ocupado}
        >
          Ahora no
        </button>
      </div>
    </div>
  );
}
