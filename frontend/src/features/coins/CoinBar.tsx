import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { useCoins } from './useCoins';
import { formatCoins } from './formatCoins';

// Marca la cápsula cuando el saldo SUBE, para animar el golpe. Solo al subir: si
// también saltara al bajar, gastar monedas se sentiría como un premio.
function useBumpOnIncrease(value: number): boolean {
  const previo = useRef(value);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    if (value > previo.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 420);
      previo.current = value;
      return () => clearTimeout(t);
    }
    previo.current = value;
  }, [value]);

  return bump;
}

function Capsula({
  img,
  valor,
  nombre,
}: {
  img: string;
  valor: number;
  nombre: string;
}) {
  const bump = useBumpOnIncrease(valor);
  return (
    <span className="coincap" data-bump={bump || undefined}>
      <img className="coincap__coin" src={img} alt="" aria-hidden="true" />
      <span className="coincap__n">{formatCoins(valor)}</span>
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
  const navigate = useNavigate();
  const { balances, listo } = useCoins();

  // Hasta que llegue el primer dato no se dibuja nada: mostrar 0 y que salte a 24
  // un segundo después se lee como si el usuario hubiera perdido monedas.
  if (!listo) return null;

  return (
    <button
      type="button"
      className="coinbar"
      onClick={() => navigate('/tienda')}
      aria-label={`Abrir la tienda. Tenés ${balances.geckcoin} geckcoin y ${balances.gcoin} gcoin`}
    >
      <Capsula img={geckcoinImg} valor={balances.geckcoin} nombre="geckcoin" />
      <Capsula img={gcoinImg} valor={balances.gcoin} nombre="gcoin" />
    </button>
  );
}
