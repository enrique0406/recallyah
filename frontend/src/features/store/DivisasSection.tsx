import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/appI18n';
import { Play } from 'lucide-react';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import gcoinMonton from '@/assets/divisa/gcoin-oro-monton.png';
import gcoinBolsa from '@/assets/divisa/gcoin-oro-bolsa.png';
import gcoinCofre from '@/assets/divisa/gcoin-oro-cofre.png';
import geckMonton from '@/assets/divisa/geckcoin-plata-monton.png';
import geckBolsa from '@/assets/divisa/geckcoin-plata-bolsa.png';
import geckCofre from '@/assets/divisa/geckcoin-plata-cofre.png';
import { ApiError } from '@/data/http';
import type { ConversionPack, DivisaTier, IapGcoinPack } from '@/data/divisas';
import { notifyError, notifyInfo, notifySuccess } from '@/shared/ui/toast';
import { useCoins } from '@/features/coins/useCoins';
import { useDivisas } from './useDivisas';

const GCOIN_TIER: Record<DivisaTier, string> = {
  monton: gcoinMonton,
  bolsa: gcoinBolsa,
  cofre: gcoinCofre,
};
const GECKCOIN_TIER: Record<DivisaTier, string> = {
  monton: geckMonton,
  bolsa: geckBolsa,
  cofre: geckCofre,
};

// Aviso suave: la recarga (RevenueCat) y los anuncios (ads) todavía no están
// conectados; por ahora avisan "Próximamente" (igual que la app).
const proximamente = (que: string) => notifyInfo(i18n.t('store.proximamenteMensaje', { que }));

// Tarjeta de anuncio premiado: mirar un anuncio → geckcoins gratis. La acción real
// (AdMob) aún no está.
function AdCard({ reward }: { reward: number }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="div-ad"
      onClick={() => proximamente(t('general.tienda.anunciosQue'))}
    >
      <span className="div-ad__icon">
        <Play size={20} />
      </span>
      <span className="div-ad__body">
        <span className="div-ad__title">{t('store.adCard.titulo')}</span>
        <span className="div-ad__sub">{t('store.adCard.subtitulo')}</span>
      </span>
      <span className="div-ad__reward">
        <span className="div-ad__free">{t('store.adCard.gratis')}</span>
        <span className="div-ad__amount">
          <img src={geckcoinImg} alt="" aria-hidden="true" />+{reward}
        </span>
      </span>
    </button>
  );
}

// Pack de recarga de gcoin (IAP). La compra real aún no está → "Próximamente".
function IapPackCard({ pack }: { pack: IapGcoinPack }) {
  const { t } = useTranslation();
  return (
    <div className={`div-pack${pack.popular ? ' is-best' : ''}`}>
      {pack.popular ? <span className="div-pack__badge">{t('store.masPopular')}</span> : null}
      <img className="div-pack__art" src={GCOIN_TIER[pack.tier]} alt="" aria-hidden="true" />
      <div className="div-pack__amount">
        <span>{pack.gcoin}</span>
        <img src={gcoinImg} alt="" aria-hidden="true" />
      </div>
      {pack.bonusPct ? <span className="div-pack__bonus">+{pack.bonusPct}%</span> : null}
      <button
        type="button"
        className="div-pack__buy"
        onClick={() => proximamente(t('store.laRecargaDeGcoin'))}
      >
        {pack.priceHint}
      </button>
    </div>
  );
}

// Cambio gcoin → geckcoin. Esto SÍ funciona (llama al backend): muestra lo que
// recibís y lo que pagás, y cambia al tocar (idempotente por clave de cliente).
function ConvertCard({
  pack,
  saldoGcoin,
  bloqueado,
  onConvert,
}: {
  pack: ConversionPack;
  saldoGcoin: number;
  bloqueado: boolean;
  onConvert: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const alcanza = saldoGcoin >= pack.gcoinCost;

  const cambiar = async () => {
    if (busy || bloqueado || !alcanza) return;
    setBusy(true);
    try {
      await onConvert();
      notifySuccess(t('store.convertCard.cambiado', { gcoin: pack.gcoinCost, geckcoin: pack.geckcoinOut }));
    } catch (e) {
      notifyError(e instanceof ApiError ? e.message : t('store.convertCard.errorCambio'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="div-pack">
      <img className="div-pack__art" src={GECKCOIN_TIER[pack.tier]} alt="" aria-hidden="true" />
      <div className="div-pack__amount">
        <span>{pack.geckcoinOut}</span>
        <img src={geckcoinImg} alt="" aria-hidden="true" />
      </div>
      <div className="div-pack__cost">
        <img src={gcoinImg} alt="" aria-hidden="true" />
        {pack.gcoinCost}
      </div>
      <button
        type="button"
        className="div-pack__buy is-convert"
        onClick={() => void cambiar()}
        disabled={busy || bloqueado || !alcanza}
      >
        {busy ? '…' : alcanza ? t('store.convertCard.cambiar') : t('store.convertCard.sinGcoin')}
      </button>
    </div>
  );
}

// Sección Divisas de la tienda: anuncio premiado, recarga de gcoin (IAP) y cambio
// gcoin → geckcoin. Espejo de la sección Divisas de la app móvil.
export function DivisasSection() {
  const { t } = useTranslation();
  const { balances } = useCoins();
  const { iapPacks, conversionPacks, listo, cambiando, cambiar } = useDivisas();

  if (!listo) return null;

  return (
    <section className="store-section div-section">
      <div className="store-sign">
        <span className="store-sign__screw is-left" aria-hidden="true" />
        {t('store.seccionDivisas')}
        <span className="store-sign__screw is-right" aria-hidden="true" />
      </div>
      <p className="store-section__sub">{t('store.seccionDivisasSubConAnuncio')}</p>

      <AdCard reward={7} />

      <h4 className="div-title">{t('store.recargarGcoin')}</h4>
      <div className="div-grid">
        {iapPacks.map((p) => (
          <IapPackCard key={p.id} pack={p} />
        ))}
      </div>

      <h4 className="div-title">{t('store.cambiarGcoinPorGeckcoin')}</h4>
      <div className="div-grid">
        {conversionPacks.map((p) => (
          <ConvertCard
            key={p.id}
            pack={p}
            saldoGcoin={balances.gcoin}
            bloqueado={cambiando}
            onConvert={() => cambiar(p.id)}
          />
        ))}
      </div>
    </section>
  );
}
