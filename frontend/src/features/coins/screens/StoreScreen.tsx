import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '@/i18n/appI18n';
import { ArrowLeft, Check } from 'lucide-react';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { ApiError } from '@/data/http';
import { PAID_COLORS } from '@/domain/tags';
import { notifyError, notifySuccess } from '@/shared/ui/toast';
import { useCoins } from '../useCoins';
import { useStoreCatalog } from '@/features/store/useStoreCatalog';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { ExampleEvent } from '@/features/store/ExampleEvent';
import { StoreFrame, type StoreSection } from '@/features/store/StoreFrame';
import { SkinPreview } from '@/features/skins/SkinPreview';
import { DivisasSection } from '@/features/store/DivisasSection';
import GeckoOffer from '@/features/store/GeckoOffer';
import { SKIN_SKU_PREFIX } from '@/features/skins/catalog';
import type { CatalogItem } from '@/data/storeCatalog';
import ProCard from '../ProCard';

// Colores de muestra para las miniaturas de skin (los tintables rotan el matiz;
// así el escaparate no queda todo del mismo tono). Los fijos ignoran el matiz.
const SKIN_SAMPLE_COLORS = ['#6C8EF5', '#EF6C6C', '#63C7A6', '#E0A33E'];

// Tarjeta grande de la vitrina (una por vista del carrusel): nombre + precio
// arriba, descripción, un evento de EJEMPLO con el estilo puesto, los swatches
// (solo colores) y el botón "Conseguir" de madera. Comprada = "Tuyo" (sin
// botón); sin saldo = botón deshabilitado "No te alcanza".
function StoreCard({
  preview,
  name,
  description,
  price,
  currency,
  owned,
  balances,
  swatches,
  onBuy,
}: {
  preview: ReactNode;
  name: string;
  description: string;
  price: number;
  currency: 'geckcoin' | 'gcoin';
  owned: boolean;
  balances: { geckcoin: number; gcoin: number };
  swatches?: ReactNode;
  onBuy: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [ocupado, setOcupado] = useState(false);
  const saldo = currency === 'gcoin' ? balances.gcoin : balances.geckcoin;
  const coinImg = currency === 'gcoin' ? gcoinImg : geckcoinImg;
  const alcanza = saldo >= price;

  const comprar = async () => {
    if (ocupado || owned || !alcanza) return;
    setOcupado(true);
    try {
      await onBuy();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className={`store-card${owned ? ' is-owned' : ''}`}>
      <div className="store-card__head">
        <span className="store-card__name">{name}</span>
        {owned ? (
          <span className="store-card__owned">
            <Check size={14} /> {t('store.tuyo')}
          </span>
        ) : (
          <span className="store-card__price">
            <img src={coinImg} alt="" aria-hidden="true" />
            {price}
          </span>
        )}
      </div>

      <p className="store-card__desc">{description}</p>
      <div className="store-card__art">{preview}</div>
      {swatches ? <div className="store-card__swatches">{swatches}</div> : null}

      {!owned ? (
        <button
          type="button"
          className={`store-card__buy${currency === 'gcoin' ? ' is-gold' : ''}`}
          onClick={() => void comprar()}
          disabled={ocupado || !alcanza}
          aria-label={t('general.tienda.conseguirA11y', { name, price })}
        >
          {alcanza ? (
            <>
              {t('general.tienda.conseguirPor')}
              <img className="store-card__buy-coin" src={coinImg} alt="" aria-hidden="true" />
              {price}
            </>
          ) : (
            t('store.noAlcanza')
          )}
        </button>
      ) : null}
    </div>
  );
}

// Preview de un paquete de color: un evento de ejemplo con el primer color.
function ColorPreview({ sku }: { sku: string }) {
  const { t } = useTranslation();
  const [ejemplo] = PAID_COLORS.filter((c) => c.sku === sku);
  if (!ejemplo) return null;
  return <ExampleEvent color={ejemplo.value} rgb={ejemplo.rgb} title={t('store.eventPreview.tituloDemo')} tag="salud" />;
}

// Tienda. Todo va dentro del MUEBLE de madera (marco + panel + cartel colgante
// "TIENDA"): billeteras arriba, las secciones con sus carruseles en el medio, y
// Pro abajo. El saldo va ENTERO (no compacto): esta es la pantalla donde el
// usuario viene a ver cuánto tiene exactamente.
export default function StoreScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const { balances } = useCoins();
  const { catalog, ownedSkus, listo, comprar } = useStoreCatalog();

  const onBuy = async (sku: string) => {
    try {
      await comprar(sku);
      notifySuccess(t('general.tienda.compraLista'));
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'insufficient') {
        notifyError(t('general.tienda.sinMonedas'));
      } else if (code === 'already-owned') {
        notifyError(t('general.tienda.yaComprado'));
      } else {
        notifyError(t('general.tienda.errorCompra'));
      }
    }
  };

  // Tarjetas de color (todas geckcoin) y de skin (currency según catálogo).
  const colorCards = catalog
    .filter((item) => item.kind !== 'skin')
    .map((item: CatalogItem) => (
      <StoreCard
        key={item.sku}
        preview={<ColorPreview sku={item.sku} />}
        name={item.name}
        description={item.description}
        price={item.price}
        currency={item.currency}
        owned={ownedSkus.includes(item.sku)}
        balances={balances}
        swatches={PAID_COLORS.filter((c) => c.sku === item.sku).map((c) => (
          <span key={c.value} className="store-swatch" style={{ background: c.value }} />
        ))}
        onBuy={() => onBuy(item.sku)}
      />
    ));

  const skinCards = catalog
    .filter((item) => item.kind === 'skin')
    .map((item: CatalogItem, i) => {
      const skinId = item.sku.startsWith(SKIN_SKU_PREFIX)
        ? item.sku.slice(SKIN_SKU_PREFIX.length)
        : item.sku;
      return (
        <StoreCard
          key={item.sku}
          preview={<SkinPreview skinId={skinId} color={SKIN_SAMPLE_COLORS[i % SKIN_SAMPLE_COLORS.length]} />}
          name={item.name}
          description={item.description}
          price={item.price}
          currency={item.currency}
          owned={ownedSkus.includes(item.sku)}
          balances={balances}
          onBuy={() => onBuy(item.sku)}
        />
      );
    });

  const sections: StoreSection[] = [
    { title: t('store.seccionColores'), items: colorCards },
    { title: t('store.seccionSkins'), items: skinCards },
  ];

  const screen = (
    <div className="screen store-screen">
      <div className="store-mueble">
        {/* Cartel colgante "TIENDA" sobre el travesaño de arriba del mueble. */}
        <div className="store-mueble__signmount">
          <span className="store-mueble__rope is-left" aria-hidden="true" />
          <span className="store-mueble__rope is-right" aria-hidden="true" />
          <div className="store-mueble__sign">{t('store.letrero').toLocaleUpperCase(intlLocale())}</div>
        </div>

        <div className="store-mueble__pane">
          <div className="store-head">
            <button type="button" className="icon-btn" onClick={() => navigate(-1)} aria-label={t('common.volver')}>
              <ArrowLeft size={20} />
            </button>
          </div>

          <div className="store-wallet">
            <div className="store-wallet__card">
              <img src={geckcoinImg} alt="" aria-hidden="true" />
              <div>
                <div className="store-wallet__n">{balances.geckcoin.toLocaleString(intlLocale())}</div>
                <div className="store-wallet__label">geckcoin</div>
                <div className="store-wallet__hint">{t('general.tienda.geckcoinHint')}</div>
              </div>
            </div>

            <div className="store-wallet__card">
              <img src={gcoinImg} alt="" aria-hidden="true" />
              <div>
                <div className="store-wallet__n">{balances.gcoin.toLocaleString(intlLocale())}</div>
                <div className="store-wallet__label">gcoin</div>
                <div className="store-wallet__hint">{t('general.tienda.gcoinHint')}</div>
              </div>
            </div>
          </div>

          {listo ? (
            <StoreFrame sections={sections} />
          ) : (
            <div className="store-packs__loading">{t('general.tienda.cargando')}</div>
          )}

          <GeckoOffer />

          <DivisasSection />

          <ProCard />
        </div>
      </div>
    </div>
  );

  if (!isDesktop) return screen;

  // Escritorio: la tienda va como mini-modal de ancho celular sobre un backdrop
  // (clic afuera = volver). La madera del mueble hace de borde del modal.
  return (
    <div className="store-modal-backdrop" role="presentation" onClick={() => navigate(-1)}>
      <div
        className="store-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t('store.letrero')}
        onClick={(e) => e.stopPropagation()}
      >
        {screen}
      </div>
    </div>
  );
}
