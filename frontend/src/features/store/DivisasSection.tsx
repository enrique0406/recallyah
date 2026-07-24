import { useState } from 'react';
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
const proximamente = (que: string) =>
  notifyInfo(`${que} está casi listo — lo estamos terminando de conectar.`);

// Tarjeta de anuncio premiado: mirar un anuncio → geckcoins gratis. La acción real
// (AdMob) aún no está.
function AdCard({ reward }: { reward: number }) {
  return (
    <button
      type="button"
      className="div-ad"
      onClick={() => proximamente('Ganar geckcoins por anuncios')}
    >
      <span className="div-ad__icon">
        <Play size={20} />
      </span>
      <span className="div-ad__body">
        <span className="div-ad__title">Ver un anuncio</span>
        <span className="div-ad__sub">Ganá geckcoins gratis</span>
      </span>
      <span className="div-ad__reward">
        <span className="div-ad__free">GRATIS</span>
        <span className="div-ad__amount">
          <img src={geckcoinImg} alt="" aria-hidden="true" />+{reward}
        </span>
      </span>
    </button>
  );
}

// Pack de recarga de gcoin (IAP). La compra real aún no está → "Próximamente".
function IapPackCard({ pack }: { pack: IapGcoinPack }) {
  return (
    <div className={`div-pack${pack.popular ? ' is-best' : ''}`}>
      {pack.popular ? <span className="div-pack__badge">MÁS POPULAR</span> : null}
      <img className="div-pack__art" src={GCOIN_TIER[pack.tier]} alt="" aria-hidden="true" />
      <div className="div-pack__amount">
        <span>{pack.gcoin}</span>
        <img src={gcoinImg} alt="" aria-hidden="true" />
      </div>
      {pack.bonusPct ? <span className="div-pack__bonus">+{pack.bonusPct}%</span> : null}
      <button
        type="button"
        className="div-pack__buy"
        onClick={() => proximamente('La recarga de gcoin')}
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
  const [busy, setBusy] = useState(false);
  const alcanza = saldoGcoin >= pack.gcoinCost;

  const cambiar = async () => {
    if (busy || bloqueado || !alcanza) return;
    setBusy(true);
    try {
      await onConvert();
      notifySuccess(`Cambiaste ${pack.gcoinCost} gcoin por ${pack.geckcoinOut} geckcoin.`);
    } catch (e) {
      notifyError(e instanceof ApiError ? e.message : 'No se pudo hacer el cambio.');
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
        {busy ? '…' : alcanza ? 'Cambiar' : 'Sin gcoin'}
      </button>
    </div>
  );
}

// Sección Divisas de la tienda: anuncio premiado, recarga de gcoin (IAP) y cambio
// gcoin → geckcoin. Espejo de la sección Divisas de la app móvil.
export function DivisasSection() {
  const { balances } = useCoins();
  const { iapPacks, conversionPacks, listo, cambiando, cambiar } = useDivisas();

  if (!listo) return null;

  return (
    <section className="store-section div-section">
      <div className="store-sign">
        <span className="store-sign__screw is-left" aria-hidden="true" />
        Divisas
        <span className="store-sign__screw is-right" aria-hidden="true" />
      </div>
      <p className="store-section__sub">Cambiá gcoin por geckcoin, recargá gcoin, o mirá un anuncio.</p>

      <AdCard reward={7} />

      <h4 className="div-title">Recargar gcoin</h4>
      <div className="div-grid">
        {iapPacks.map((p) => (
          <IapPackCard key={p.id} pack={p} />
        ))}
      </div>

      <h4 className="div-title">Cambiar gcoin por geckcoin</h4>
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
