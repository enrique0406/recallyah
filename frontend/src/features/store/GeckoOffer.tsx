import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import gcoinImg from '@/assets/coins/gcoin.png';
import geckcoinImg from '@/assets/coins/geckcoin.png';
import { ApiError } from '@/data/http';
import { useStore } from '@/data/store';
import { useIsDark } from '@/data/theme';
import type { GeckoType } from '@/domain/types';
import {
  connectionStreak,
  geckoName,
  geckoOrder,
  petPoints,
  unlockedGeckoCount,
} from '@/domain/pet';
import { geckoFrames } from '@/data/petFrames';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import { notifyError, notifyInfo, notifySuccess } from '@/shared/ui/toast';
import { Info } from '@/shared/ui/icons';
import { useGeckos } from './useGeckos';

// Días conectados seguidos para que aparezca la oferta. Antes de la racha no
// tiene sentido venderle personajes a alguien que todavía no se enganchó.
const STREAK_TO_UNLOCK = 3;
const ALL_GECKOS: GeckoType[] = ['princesa', 'mago', 'ninja'];

// Color de cada personaje (tomado de su arte) + una línea de gancho. El color
// tiñe el marco, el switch activo y los acentos de la tarjeta.
// `tagline` es la clave de traducción de la línea de gancho.
const GECKO_META: Record<GeckoType, { color: string; color2: string; tagline: string }> = {
  mago: { color: '#7A2E86', color2: '#A24FB0', tagline: 'store.geckoOffer.taglineMago' },
  princesa: { color: '#C93A6E', color2: '#9B3FC4', tagline: 'store.geckoOffer.taglinePrincesa' },
  ninja: { color: '#3E9B34', color2: '#B0413F', tagline: 'store.geckoOffer.taglineNinja' },
  // 'duende' no se vende todavía (no está en ALL_GECKOS) — entrada solo para
  // que el Record<GeckoType, ...> compile.
  duende: { color: '#2E8B7A', color2: '#4FB0A2', tagline: '' },
};

// Retrato recortado del personaje (cabeza + torso, sin todo el cuerpo). Usa el
// primer frame idle de la fase 1.
function GeckoPortrait({ tipo, color }: { tipo: GeckoType; color: string }) {
  const isDark = useIsDark();
  const loaders = useMemo(() => {
    const f = geckoFrames(tipo, 1, 'idle', isDark ? 'dark' : 'light');
    return f.length ? [f[0]] : [];
  }, [tipo, isDark]);
  const urls = usePetFrames(loaders, true);
  const src = urls[0];

  return (
    <div
      className="gko-portrait"
      style={{ background: `radial-gradient(120% 100% at 50% 18%, ${color}2e, transparent 70%)` }}
    >
      {src && <img src={src} alt={geckoName(tipo)} className="gko-portrait__img" draggable={false} />}
    </div>
  );
}

// Un botón de compra (una moneda). Deshabilitado si no alcanza el saldo.
function BuyPill({
  img,
  price,
  label,
  busy,
  color,
  onClick,
}: {
  img: string;
  price: number;
  label: string;
  busy: boolean;
  color: string;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="gko-buy"
      style={{ background: color, borderColor: color }}
      disabled={busy}
      onClick={onClick}
      aria-label={t('store.geckoOffer.comprarPor', { amount: price, currency: label })}
    >
      <img src={img} alt="" aria-hidden="true" />
      <span className="gko-buy__n">{price}</span>
      <span className="gko-buy__u">{label}</span>
    </button>
  );
}

// Oferta de PERSONAJES DE RACHA en la tienda. Aparece tras 3 días conectados y
// solo muestra los geckos que todavía NO tenés (nacido + progreso + comprados).
// El switch alterna entre los dos personajes disponibles; cada uno es su propio
// "modal" horizontal con retrato, gancho y las dos formas de pago.
export default function GeckoOffer() {
  const { t } = useTranslation();
  const nombre = (g: GeckoType) => t(`habits.geckoNombres.${g}`, { defaultValue: geckoName(g) });
  const appDays = useStore((s) => s.appDays);
  const completions = useStore((s) => s.completions);
  const pet = useStore((s) => s.pet);
  const { owned: comprados, prices, comprar } = useGeckos();

  const [busy, setBusy] = useState(false);

  const streak = useMemo(() => connectionStreak(appDays), [appDays]);

  // Ya tuyos = desbloqueados por progreso (nacido primero, en orden) ∪ comprados.
  const yaTengo = useMemo(() => {
    const porProgreso = geckoOrder(pet.tipo).slice(0, unlockedGeckoCount(petPoints(completions)));
    return new Set<GeckoType>([...porProgreso, ...comprados]);
  }, [pet.tipo, completions, comprados]);

  const enVenta = ALL_GECKOS.filter((g) => !yaTengo.has(g));

  const [sel, setSel] = useState<GeckoType | null>(null);
  const activo: GeckoType | undefined = (sel && enVenta.includes(sel) ? sel : enVenta[0]);

  // No hay oferta si: no llegó a la racha, o ya los tenés todos.
  if (streak < STREAK_TO_UNLOCK || !activo) return null;

  const meta = GECKO_META[activo];

  const buy = async (currency: 'geckcoin' | 'gcoin') => {
    if (busy) return;
    setBusy(true);
    try {
      await comprar(activo, currency);
      notifySuccess(t('store.geckoOffer.desbloqueadoMensaje', { name: nombre(activo) }));
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'insufficient') notifyError(t('general.tienda.sinMonedas'));
      else if (code === 'already-owned') notifyError(t('general.tienda.yaPersonaje'));
      else notifyError(t('general.tienda.errorCompra'));
    } finally {
      setBusy(false);
    }
  };

  const verProgreso = () =>
    notifyInfo(t('store.geckoOffer.tambienGratisMensaje'));

  return (
    <section
      className="gko-card"
      style={{
        // El marco de colores toma los del personaje activo.
        ['--gko' as string]: meta.color,
        ['--gko2' as string]: meta.color2,
      }}
    >
      <div className="gko-card__top">
        <span className="gko-card__eyebrow">{t('store.geckoOffer.eyebrow')}</span>
        <button type="button" className="gko-info" onClick={verProgreso} aria-label={t('store.geckoOffer.comoSeDesbloquean')}>
          <Info size={16} />
        </button>
      </div>

      {/* Switch entre los personajes en venta (uno solo si ya tenés dos). */}
      {enVenta.length > 1 && (
        <div className="gko-switch" role="tablist" aria-label={t('general.tienda.elegirPersonaje')}>
          {enVenta.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={g === activo}
              className={`gko-switch__opt${g === activo ? ' is-on' : ''}`}
              style={g === activo ? { background: GECKO_META[g].color } : undefined}
              onClick={() => setSel(g)}
            >
              {nombre(g)}
            </button>
          ))}
        </div>
      )}

      <div className="gko-body">
        <GeckoPortrait key={activo} tipo={activo} color={meta.color} />

        <div className="gko-info-col">
          <h3 className="gko-name">{nombre(activo)}</h3>
          <p className="gko-tag">{t(meta.tagline)}</p>

          <div className="gko-buys">
            <BuyPill
              img={geckcoinImg}
              price={prices.geckcoin}
              label="geckcoin"
              busy={busy}
              color={meta.color}
              onClick={() => void buy('geckcoin')}
            />
            <BuyPill
              img={gcoinImg}
              price={prices.gcoin}
              label="gcoin"
              busy={busy}
              color={meta.color}
              onClick={() => void buy('gcoin')}
            />
          </div>

          <button type="button" className="gko-progress-hint" onClick={verProgreso}>
            <Info size={13} /> {t('store.geckoOffer.desbloquearGratis')}
          </button>
        </div>
      </div>
    </section>
  );
}
