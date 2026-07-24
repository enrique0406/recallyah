import { useMemo, useState } from 'react';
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
import { useCoins } from '@/features/coins/useCoins';
import { useGeckos } from './useGeckos';

// Días conectados seguidos para que aparezca la oferta. Antes de la racha no
// tiene sentido venderle personajes a alguien que todavía no se enganchó.
const STREAK_TO_UNLOCK = 3;
const ALL_GECKOS: GeckoType[] = ['princesa', 'mago', 'ninja'];

// Color de cada personaje (tomado de su arte) + una línea de gancho. El color
// tiñe el marco, el switch activo y los acentos de la tarjeta.
const GECKO_META: Record<GeckoType, { color: string; color2: string; tagline: string }> = {
  mago: { color: '#7A2E86', color2: '#A24FB0', tagline: 'Un hechicero para acompañar tu racha.' },
  princesa: { color: '#C93A6E', color2: '#9B3FC4', tagline: 'La realeza de tu constancia.' },
  ninja: { color: '#3E9B34', color2: '#B0413F', tagline: 'Disciplina silenciosa, día tras día.' },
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
  alcanza,
  busy,
  color,
  onClick,
}: {
  img: string;
  price: number;
  label: string;
  alcanza: boolean;
  busy: boolean;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="gko-buy"
      style={alcanza ? { background: color, borderColor: color } : undefined}
      disabled={!alcanza || busy}
      onClick={onClick}
      aria-label={`Comprar por ${price} ${label}`}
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
  const appDays = useStore((s) => s.appDays);
  const completions = useStore((s) => s.completions);
  const pet = useStore((s) => s.pet);
  const { balances } = useCoins();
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
      notifySuccess(`¡${geckoName(activo)} desbloqueado! Ya lo tenés en tu colección de geckos.`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'insufficient') notifyError('No te alcanzan las monedas para eso.');
      else if (code === 'already-owned') notifyError('Ya tenés ese personaje.');
      else notifyError('No se pudo completar la compra. Probá de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const verProgreso = () =>
    notifyInfo(
      'También podés desbloquearlos gratis: se abren solos al progresar tus geckos (en orden aleatorio). Comprarlos es solo el atajo.',
    );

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
        <span className="gko-card__eyebrow">Personajes de racha</span>
        <button type="button" className="gko-info" onClick={verProgreso} aria-label="Cómo se desbloquean">
          <Info size={16} />
        </button>
      </div>

      {/* Switch entre los personajes en venta (uno solo si ya tenés dos). */}
      {enVenta.length > 1 && (
        <div className="gko-switch" role="tablist" aria-label="Elegir personaje">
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
              {geckoName(g)}
            </button>
          ))}
        </div>
      )}

      <div className="gko-body">
        <GeckoPortrait key={activo} tipo={activo} color={meta.color} />

        <div className="gko-info-col">
          <h3 className="gko-name">{geckoName(activo)}</h3>
          <p className="gko-tag">{meta.tagline}</p>

          <div className="gko-buys">
            <BuyPill
              img={geckcoinImg}
              price={prices.geckcoin}
              label="geckcoin"
              alcanza={balances.geckcoin >= prices.geckcoin}
              busy={busy}
              color={meta.color}
              onClick={() => void buy('geckcoin')}
            />
            <BuyPill
              img={gcoinImg}
              price={prices.gcoin}
              label="gcoin"
              alcanza={balances.gcoin >= prices.gcoin}
              busy={busy}
              color={meta.color}
              onClick={() => void buy('gcoin')}
            />
          </div>

          <button type="button" className="gko-progress-hint" onClick={verProgreso}>
            <Info size={13} /> o desbloquealo gratis por progreso
          </button>
        </div>
      </div>
    </section>
  );
}
