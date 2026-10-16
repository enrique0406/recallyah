import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { previewCredit, useCoins } from './useCoins';
import { flyCoins } from './coinFlight';

// VISTA PREVIA (solo en `npm run dev`). El modal real depende de que haya un día
// CERRADO, sin cobrar y con monedas — o sea, no se puede abrir a demanda: hay que
// esperar al día siguiente de haber cumplido. Para verlo mientras se ajusta el
// diseño, poné en frontend/.env:
//
//   VITE_PREVIEW_REWARD=1
//
// Doblemente cerrado: además de la variable, exige `import.meta.env.DEV`, que en
// el build de producción es `false` y hace que Vite BORRE esta rama del bundle.
// Aunque alguien deje la variable puesta al desplegar, no existe.
const PREVIEW =
  import.meta.env.DEV &&
  (import.meta.env as Record<string, string | undefined>).VITE_PREVIEW_REWARD === '1';

const PREVIEW_PENDING = {
  day: '2026-07-19',
  programados: 5,
  cumplidos: 4,
  cap: 8,
  cobrable: 6,
  cobrado: false,
  // En true a propósito: con ADS_ENABLED apagado en el backend el botón ×2 nunca
  // se dibuja, así que esta es la única forma de ver cómo queda con los tres.
  puedeDuplicar: true,
};

// Tarjeta de las monedas del día CERRADO. El modal SOLO interrumpe cuando el día
// se cumplió ENTERO (celebración). Un día a medias no abre el modal: su recompensa
// se cobra sola al abrir la app al día siguiente, así el modal deja de aparecer
// "siempre" y queda reservado para el día redondo.
//
// Es un overlay y no un cartel dentro de una pantalla: el usuario tiene que verla
// entre a la sección que entre, y es el único momento en que la app le pide algo
// antes de dejarlo seguir.
export default function DailyRewardCard() {
  const { t } = useTranslation();
  const coins = useCoins();
  // En vista previa el contenido es de mentira y los botones NO le pegan al
  // servidor: cobrar de verdad gastaría el día cerrado real y no habría con qué
  // volver a mirar el modal.
  const pending = PREVIEW ? PREVIEW_PENDING : coins.pending;
  const listo = PREVIEW ? true : coins.listo;
  const [ocupado, setOcupado] = useState(false);
  // Cerrada a mano: se guarda en memoria, no en disco. Si el usuario recarga la
  // página vuelve a verla, y está bien — no cobrar es perder monedas ganadas.
  const [cerrada, setCerrada] = useState(false);
  // Punto de partida del vuelo: la moneda grande de la tarjeta.
  const coinRef = useRef<HTMLSpanElement>(null);

  // ¿Hay un día cerrado con monedas sin cobrar? (cobrable 0 = día fallado entero,
  // no hay nada que dar.)
  const hayPendiente = listo && !!pending.day && !pending.cobrado && pending.cobrable > 0;
  // Día REDONDO: cumpliste todo lo que había programado. Solo estos abren el modal.
  const completo = pending.programados > 0 && pending.cumplidos >= pending.programados;

  // Día A MEDIAS: la recompensa no se pierde ni interrumpe con un modal. Se acredita
  // sola la primera vez que abrís la app con ese día pendiente ("conectarte para
  // recibir la recompensa"); el HUD la muestra subiendo. El ref evita cobrar dos
  // veces aunque el efecto se re-ejecute antes de que el servidor confirme.
  const autoCobrado = useRef(false);
  useEffect(() => {
    if (PREVIEW) return;
    if (hayPendiente && !completo && !autoCobrado.current) {
      autoCobrado.current = true;
      void coins.aceptar();
    }
  }, [hayPendiente, completo, coins]);

  // El modal solo aparece para el día redondo (en vista previa se ignora este
  // requisito para poder mirar el diseño con un ratio parcial).
  if (!hayPendiente || cerrada || (!completo && !PREVIEW)) {
    return null;
  }

  // En vista previa no se cobra de verdad (no hay día cerrado que cobrar), pero
  // el saldo del HUD se acredita en local para poder ver el efecto completo:
  // vuelo + contador subiendo. Solo existe en `npm run dev`.
  const aceptar = PREVIEW ? async () => previewCredit(pending.cobrable) : coins.aceptar;
  const duplicar = PREVIEW ? async () => previewCredit(pending.cobrable) : coins.duplicar;

  // Cobrar con vuelo: las monedas salen de la tarjeta hacia el HUD, el modal se
  // va enseguida (no tiene sentido tapar el destino del vuelo con el modal), y
  // el contador sube cuando aterrizan.
  //
  // El vuelo arranca ANTES de esperar al servidor a propósito: el usuario ya
  // tocó, y hacerlo esperar la ida y vuelta rompe la sensación de causa-efecto.
  // Si la llamada falla, `useCoins` resincroniza y el saldo vuelve a su valor
  // real — el adorno mintió medio segundo, que es preferible a medio segundo de
  // nada.
  const cobrar = (fn: () => Promise<void>) => {
    if (ocupado) return; // el servidor es idempotente, pero no hace falta martillarlo
    setOcupado(true);
    flyCoins(coinRef.current, 'geckcoin', pending.cobrable);

    // El modal se retira apenas las monedas salieron, para despejar el camino.
    window.setTimeout(() => setCerrada(true), 220);

    void fn().finally(() => setOcupado(false));
  };

  return (
    <div className="reward-backdrop" role="dialog" aria-modal="true" aria-label={t('store.recompensaDiaria.monedasDelDia')}>
      <div className="reward-card">
        <span className="reward-card__coin-wrap" ref={coinRef}>
          <img className="reward-card__coin" src={geckcoinImg} alt="" aria-hidden="true" />
        </span>

        <div className="reward-card__eyebrow">{t('store.recompensaDiaria.ayer')}</div>
        <div className="reward-card__amount">
          {pending.cobrable}
          <span className="reward-card__unit">geckcoin</span>
        </div>

        {/* El ratio se dibuja además de nombrarse: una barra al 80% se entiende
            antes de leer "4 de 5". El texto queda como pie, no como titular. */}
        <div
          className="reward-card__meter"
          role="img"
          aria-label={t('store.recompensaDiaria.cumplidosA11y', { cumplidos: pending.cumplidos, programados: pending.programados })}
        >
          <div
            className="reward-card__meter-fill"
            style={{
              width: `${
                pending.programados > 0
                  ? Math.min(100, (pending.cumplidos / pending.programados) * 100)
                  : 0
              }%`,
            }}
          />
        </div>
        <div className="reward-card__detail" aria-hidden="true">
          {t('store.recompensaDiaria.deEventos', {
            count: pending.programados,
            cumplidos: pending.cumplidos,
            programados: pending.programados,
          })}
        </div>

        <button
          type="button"
          className="btn-primary reward-card__accept"
          onClick={() => cobrar(aceptar)}
          disabled={ocupado}
        >
          {t('store.recompensaDiaria.cobrar', { cobrable: pending.cobrable })}
        </button>

        {/* Solo si el backend lo habilita (ADS_ENABLED). Con la bandera apagada,
            `puedeDuplicar` viene false y el botón no existe: no tiene sentido
            ofrecer un x2 que el servidor va a rechazar con 403. */}
        {pending.puedeDuplicar && (
          <button
            type="button"
            className="btn-ghost reward-card__x2"
            onClick={() => cobrar(duplicar)}
            disabled={ocupado}
          >
            {t('store.recompensaDiaria.verAnuncioX2')}
          </button>
        )}

        <button
          type="button"
          className="reward-card__later"
          onClick={() => setCerrada(true)}
          disabled={ocupado}
        >
          {t('store.recompensaDiaria.ahoraNo')}
        </button>
      </div>
    </div>
  );
}
