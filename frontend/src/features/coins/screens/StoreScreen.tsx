import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { ApiError } from '@/data/http';
import { PAID_COLORS } from '@/domain/tags';
import { notifyError, notifySuccess } from '@/shared/ui/toast';
import { useCoins } from '../useCoins';
import { useStoreCatalog } from '@/features/store/useStoreCatalog';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { ColorSwatch } from '@/features/store/ColorSwatch';
import { ExampleEvent } from '@/features/store/ExampleEvent';
import { Carousel } from '@/features/store/Carousel';
import type { CatalogItem } from '@/data/storeCatalog';
import ProCard from '../ProCard';

// Vista previa de un paquete: UN evento de ejemplo con el diseño + el resto de
// colores como swatches. Ver cómo queda un evento es la mitad de la decisión de
// compra; un nombre y un precio no alcanzan para querer un estilo.
function PackPreview({ sku }: { sku: string }) {
  const colores = PAID_COLORS.filter((c) => c.sku === sku);
  const [ejemplo, ...resto] = colores;
  return (
    <div className="store-pack__preview">
      {ejemplo && (
        <ExampleEvent color={ejemplo.value} rgb={ejemplo.rgb} title="Gimnasio" tag="salud" />
      )}
      {resto.length > 0 && (
        <div className="store-pack__swatches">
          {resto.map((c) => (
            <ColorSwatch key={c.value} value={c.value} rgb={c.rgb} size={22} />
          ))}
        </div>
      )}
    </div>
  );
}

function PackCard({
  item,
  owned,
  saldo,
  onBuy,
}: {
  item: CatalogItem;
  owned: boolean;
  saldo: number;
  onBuy: (sku: string) => Promise<void>;
}) {
  const [ocupado, setOcupado] = useState(false);
  const alcanza = saldo >= item.price;

  const comprar = async () => {
    if (ocupado || owned) return;
    setOcupado(true);
    try {
      await onBuy(item.sku);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className={`store-pack${owned ? ' is-owned' : ''}`}>
      <div className="store-pack__head">
        <div className="store-pack__title">{item.name}</div>
        {owned ? (
          <span className="store-pack__owned">
            <Check size={14} /> Tuyo
          </span>
        ) : (
          <span className="store-pack__price">
            <img src={geckcoinImg} alt="" aria-hidden="true" />
            {item.price}
          </span>
        )}
      </div>

      <p className="store-pack__desc">{item.description}</p>
      <PackPreview sku={item.sku} />

      {!owned && (
        <button
          type="button"
          className="btn-primary store-pack__buy"
          onClick={() => void comprar()}
          disabled={ocupado || !alcanza}
        >
          {alcanza ? `Conseguir por ${item.price}` : 'No te alcanza'}
        </button>
      )}
    </div>
  );
}

// Tienda. Los saldos en grande + los paquetes de colores + Pro.
//
// El saldo va ENTERO (no compacto): esta es la pantalla donde el usuario viene a
// ver cuánto tiene exactamente. El formato corto es del HUD, que compite por
// ancho con el título.
export default function StoreScreen() {
  const navigate = useNavigate();
  // En escritorio la tienda no ocupa el área ancha: se muestra como un mini-modal
  // con ancho de celular (mismo estilo mobile-first de las tarjetas). En móvil es
  // la pantalla completa de siempre.
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const { balances } = useCoins();
  const { catalog, ownedSkus, listo, comprar } = useStoreCatalog();

  const onBuy = async (sku: string) => {
    try {
      await comprar(sku);
      notifySuccess('¡Listo! Aplicalo a una etiqueta desde Rutinas → #tags.');
    } catch (e) {
      // El backend manda un code tipado: cada caso, su mensaje.
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'insufficient') {
        notifyError('No te alcanzan las monedas para eso.');
      } else if (code === 'already-owned') {
        notifyError('Ya tenés ese paquete.');
      } else {
        notifyError('No se pudo completar la compra. Probá de nuevo.');
      }
    }
  };

  const screen = (
    <div className="screen store-screen">
      <div className="screen-header store-head">
        <button type="button" className="icon-btn" onClick={() => navigate(-1)} aria-label="Volver">
          <ArrowLeft size={20} />
        </button>
        <div className="screen-title">Tienda</div>
      </div>

      <div className="store-wallet">
        <div className="store-wallet__card">
          <img src={geckcoinImg} alt="" aria-hidden="true" />
          <div>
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
            <div className="store-wallet__hint">Vienen con Pro</div>
          </div>
        </div>
      </div>

      {/* Paquetes de colores para las etiquetas. */}
      <section className="store-section">
        <h2 className="store-section__title">Colores de etiqueta</h2>
        <p className="store-section__sub">
          Los colores nuevos no suman etiquetas: le cambian el look a las que ya tenés.
        </p>

        {listo ? (
          // UNA tarjeta de paquete a la vez, se pasa con los puntos.
          <Carousel
            ariaLabel="Paquetes de colores"
            // La web solo vende COLORES; los skins (kind:'skin') son de móvil.
            slides={catalog.filter((item) => item.kind !== 'skin').map((item) => (
              <PackCard
                key={item.sku}
                item={item}
                owned={ownedSkus.includes(item.sku)}
                saldo={balances.geckcoin}
                onBuy={onBuy}
              />
            ))}
          />
        ) : (
          <div className="store-packs__loading">Cargando la tienda…</div>
        )}
      </section>

      <ProCard />
    </div>
  );

  if (!isDesktop) return screen;

  // Escritorio: el mismo contenido, encuadrado como mini-modal de celular sobre
  // un backdrop. Cerrar = volver (clic afuera o el botón de atrás del header).
  return (
    <div className="store-modal-backdrop" role="presentation" onClick={() => navigate(-1)}>
      <div
        className="store-modal-frame"
        role="dialog"
        aria-modal="true"
        aria-label="Tienda"
        onClick={(e) => e.stopPropagation()}
      >
        {screen}
      </div>
    </div>
  );
}
