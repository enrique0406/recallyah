import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { useCoins } from './useCoins';
import { formatCoins } from './formatCoins';
import { registerCoinTarget, type Currency } from './coinFlight';

/** Cuándo empieza a subir el número: cuando las primeras monedas ya aterrizaron. */
const CUENTA_DELAY_MS = 320;
const CUENTA_MS = 620;

// Cuenta ascendente hacia `valor`. Devuelve [mostrado, subiendo].
//
// Existe para que el número NO salte de golpe: el saldo real llega apenas
// responde el servidor, pero en pantalla tiene que subir MIENTRAS las monedas
// caen, que es lo que hace sentir que esas monedas son las que entraron.
function useCountUp(valor: number): [number, boolean] {
  const [mostrado, setMostrado] = useState(valor);
  const [subiendo, setSubiendo] = useState(false);
  const previo = useRef(valor);
  // La primera vez no se anima: contar desde 0 hasta 2.000.000 al abrir la app
  // sería un contador de casino, no un premio.
  const primera = useRef(true);

  useEffect(() => {
    const desde = previo.current;
    previo.current = valor;

    if (primera.current) {
      primera.current = false;
      setMostrado(valor);
      return;
    }
    // Solo se cuenta al SUBIR. Gastar monedas baja el número de una: alargar una
    // pérdida es castigar al usuario con una animación.
    if (valor <= desde) {
      setMostrado(valor);
      return;
    }

    setSubiendo(true);
    let raf = 0;
    let inicio = 0;

    const paso = (t: number) => {
      if (!inicio) inicio = t;
      const p = (t - inicio - CUENTA_DELAY_MS) / CUENTA_MS;
      if (p < 0) {
        raf = requestAnimationFrame(paso);
        return;
      }
      if (p >= 1) {
        setMostrado(valor);
        setSubiendo(false);
        return;
      }
      // Desacelera al final: el último tramo se lee como que "se acomoda".
      const eased = 1 - (1 - p) * (1 - p);
      setMostrado(Math.round(desde + (valor - desde) * eased));
      raf = requestAnimationFrame(paso);
    };

    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);

  return [mostrado, subiendo];
}

function Capsula({
  img,
  valor,
  nombre,
}: {
  img: string;
  valor: number;
  nombre: Currency;
}) {
  const [mostrado, subiendo] = useCountUp(valor);
  const ref = useRef<HTMLSpanElement>(null);

  // La cápsula se anuncia como destino del vuelo. Al desmontarse se borra, para
  // que no queden coordenadas de un elemento que ya no está.
  useEffect(() => {
    registerCoinTarget(nombre, ref.current);
    return () => registerCoinTarget(nombre, null);
  }, [nombre]);

  return (
    <span className="coincap" ref={ref} data-bump={subiendo || undefined}>
      <img className="coincap__coin" src={img} alt="" aria-hidden="true" />
      <span className="coincap__n">{formatCoins(mostrado)}</span>
      <span className="sr-only">{nombre}</span>
    </span>
  );
}

// Saldos de las dos monedas. Vive en el shell, así que se ve en TODAS las secciones.
// Tocarlo lleva a la tienda.
//
// Ocupa el lugar que tenía el botón flotante de Pro, que se retiró: Pro pasó a vivir
// DENTRO de la tienda, que es donde uno espera encontrar lo que se compra. Nadie
// queda sin camino a Pro — Ajustes ya tenía su propia sección.
export default function CoinBar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { balances, listo } = useCoins();

  // Hasta que llegue el primer dato no se dibuja nada: mostrar 0 y que salte a 24
  // un segundo después se lee como si el usuario hubiera perdido monedas.
  if (!listo) return null;

  return (
    <button
      type="button"
      className="coinbar"
      onClick={() => navigate('/tienda', { state: { backgroundLocation: location } })}
      aria-label={t('store.coinBar.abrirTienda', { geckcoin: balances.geckcoin, gcoin: balances.gcoin })}
    >
      <Capsula img={geckcoinImg} valor={balances.geckcoin} nombre="geckcoin" />
      <Capsula img={gcoinImg} valor={balances.gcoin} nombre="gcoin" />
    </button>
  );
}
