import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { useCoins } from '../useCoins';
import ProCard from '../ProCard';

// Tienda — ESQUELETO. El catálogo (paletas de hashtag, efectos de racha, marcos del
// gecko, temas, íconos de app) y las compras de gcoin son pasos posteriores del
// roadmap; esto existe para que la píldora de monedas tenga a dónde llevar y para
// que el usuario vea sus dos saldos en grande.
//
// A propósito NO se inventa un catálogo de mentira: un botón de "comprar" que no
// compra es peor que no tener el botón.
export default function StoreScreen() {
  const navigate = useNavigate();
  const { balances } = useCoins();

  return (
    <div className="screen">
      <div className="screen-header store-head">
        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate(-1)}
          aria-label="Volver"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="screen-title">Tienda</div>
      </div>

      <div className="store-wallet">
        <div className="store-wallet__card">
          <img src={geckcoinImg} alt="" aria-hidden="true" />
          <div>
            {/* Acá el saldo va ENTERO, no compacto: es la pantalla donde el usuario
                viene a ver cuánto tiene exactamente. El formato corto es del HUD,
                que compite por ancho con el título de la pantalla. */}
            <div className="store-wallet__n">{balances.geckcoin.toLocaleString('es-CR')}</div>
            <div className="store-wallet__label">geckcoin</div>
            <div className="store-wallet__hint">Se ganan cumpliendo tu día</div>
          </div>
        </div>

        <div className="store-wallet__card">
          <img src={gcoinImg} alt="" aria-hidden="true" />
          <div>
            <div className="store-wallet__n">{balances.gcoin.toLocaleString('es-CR')}</div>
            <div className="store-wallet__label">gcoin</div>
            <div className="store-wallet__hint">Se compran</div>
          </div>
        </div>
      </div>

      <ProCard />

      <div className="store-soon">
        <p>
          Acá van a estar las paletas de <b>#hashtag</b>, los efectos de racha, los marcos
          del gecko y los temas de la app.
        </p>
        <p className="store-soon__small">Todavía no hay nada a la venta.</p>
      </div>
    </div>
  );
}
