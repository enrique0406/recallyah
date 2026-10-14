import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/data/store';
import {
  connectionStreak,
  geckoName,
  geckoOrder,
  geckoPhase,
  GECKO_SPAN,
  incubationDayCount,
  INCUBATION_DAYS,
  MAX_POINTS,
  petPoints,
  phaseProgress,
  phaseTarget,
} from '@/domain/pet';
import type { GeckoType } from '@/domain/types';
import { eggFrames, geckoFrames, type EggKind, type PetTheme } from '@/data/petFrames';
import { useIsDark, useTheme } from '@/data/theme';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import { Back, ChevronRight, Flame, LayoutGrid, Wrench } from '@/shared/ui/icons';
import GeckoPlayer from '@/features/habits/components/GeckoPlayer';
import GeckoCollectionSheet from '@/features/habits/components/GeckoCollectionSheet';
import { useGeckos } from '@/features/store/useGeckos';
import { getUser } from '@/data/auth';
import { isAdminEmail } from '@/shared/admin';

// FPS como en PR: idle más lento, interacción más viva.
const IDLE_FPS = 7;
const INTER_FPS = 11;
const EGG_PLAY_FPS = 9;

// Zona protagonista de la mascota, arriba de la pantalla de Hábitos.
export default function PetZone() {
  const completions = useStore((s) => s.completions);
  const appDays = useStore((s) => s.appDays);
  const pet = useStore((s) => s.pet);
  const hatchPet = useStore((s) => s.hatchPet);
  const gender = useTheme((s) => s.gender);

  const isDark = useIsDark();
  const theme: PetTheme = isDark ? 'dark' : 'light';

  // Incubación = días distintos con la app abierta (2 días incuba; al 3.º nace).
  const incubated = useMemo(() => incubationDayCount(appDays), [appDays]);
  // Racha de CONEXIÓN (días seguidos abriendo la app).
  const connStreak = useMemo(() => connectionStreak(appDays), [appDays]);
  // Puntos de progreso: 1 por cada evento completado → evolucionan al gecko.
  const points = useMemo(() => petPoints(completions), [completions]);
  // Progresión: gecko actual = el último desbloqueado; su fase depende de los
  // puntos DENTRO de ese gecko (cada 270 pts se completa uno y se abre el next).
  // Geckos COMPRADOS en la tienda: desbloqueados directo. Van PRIMERO en el orden
  // (después del nacido), así los puntos los completan antes de abrir por progreso
  // al que falta.
  const purchasedGeckos = useGeckos().owned;
  // Orden de progresión OWNED-FIRST: nacido → comprados → el resto. Los puntos
  // llenan cada gecko de a 2700 EN ESTE ORDEN; cada uno tiene su propio 0→2700.
  const order = useMemo(() => {
    const base = geckoOrder(pet.tipo);
    if (base.length === 0) return base;
    const [born, ...rest] = base;
    const owned = rest.filter((g) => purchasedGeckos.includes(g));
    const locked = rest.filter((g) => !purchasedGeckos.includes(g));
    return [born, ...owned, ...locked];
  }, [pet.tipo, purchasedGeckos]);
  // Progreso PROPIO de cada gecko según su lugar en el orden.
  const geckoProgress = (i: number) => Math.max(0, Math.min(GECKO_SPAN, points - i * GECKO_SPAN));
  // Desbloqueados = siempre los que poseés (nacido + comprados) + los que abrió el
  // progreso. Para abrir el SIGUIENTE por progreso hay que completar TODOS los que
  // ya tenés (a menos que lo compres).
  const ownedBase = 1 + order.slice(1).filter((g) => purchasedGeckos.includes(g)).length;
  const unlocked = Math.min(order.length || 1, Math.max(ownedBase, Math.floor(points / GECKO_SPAN) + 1));
  // Gecko ACTIVO = el que recibe puntos ahora (el primero sin completar).
  const currentIdx = Math.min(Math.floor(points / GECKO_SPAN), Math.max(0, order.length - 1));
  const currentType = order[currentIdx] ?? pet.tipo;
  const within = geckoProgress(currentIdx);
  // Puntos por gecko para la colección: cada cuadro con SU propio progreso.
  const progressByType = useMemo(() => {
    const map: Partial<Record<GeckoType, number>> = {};
    order.slice(0, unlocked).forEach((t, i) => {
      map[t] = Math.max(0, Math.min(GECKO_SPAN, points - i * GECKO_SPAN));
    });
    return map;
  }, [order, unlocked, points]);
  // Vista previa: muestra los 3 personajes y las 3 fases sin tocar completions
  // ni pet_states — no desbloquea nada de verdad, solo lo pinta para poder
  // revisar el arte (para eso existe el backoffice: monedas, Pro y verificar
  // que los personajes estén bien hechos). Visible en dev SIEMPRE, y en
  // producción solo para el email admin (VITE_ADMIN_EMAILS) — nunca para un
  // usuario real.
  const canPreview = import.meta.env.DEV || isAdminEmail(getUser()?.email);
  const [previewMode, setPreviewMode] = useState(false);
  const collectionUnlocked = useMemo(
    () => (previewMode ? order : order.slice(0, unlocked)),
    [order, unlocked, previewMode],
  );

  // Fase de UI, DERIVADA. Días 1-2 = huevo; al 3.º día (incubated >= 3) nace
  // directo el gecko: disparamos la eclosión y mostramos 'hatching' un instante.
  const phase: 'egg' | 'hatching' | 'born' = pet.eclosionado
    ? 'born'
    : incubated >= INCUBATION_DAYS
      ? 'hatching'
      : 'egg';

  // Dispara la eclosión (server-authoritative, con sesgo por género) cuando el
  // huevo cumple los días, sin animación de huevo. Reintenta al revisitar si el
  // server no respondió (sigue sin estar eclosionado).
  const hatching = phase === 'hatching';
  useEffect(() => {
    if (hatching) hatchPet(gender ?? undefined);
  }, [hatching, gender, hatchPet]);

  // Estado del gecko nacido + flechas de "subió de progreso".
  const [estado, setEstado] = useState<'idle' | 'inter'>('idle');
  const [gain, setGain] = useState(false);
  const [collOpen, setCollOpen] = useState(false); // colección de geckos

  // Gecko que se está MIRANDO en el display. Por defecto el activo; podés
  // seleccionar otro (desde la colección) para verlo, pero al SUMAR PUNTOS el
  // display VUELVE al activo (ajuste en render, no effect).
  const [viewType, setViewType] = useState(currentType);
  const [seenPoints, setSeenPoints] = useState(points);
  if (points !== seenPoints) {
    setSeenPoints(points);
    setViewType(currentType);
  }
  // Puntos/fase del gecko que se MIRA: los anteriores al activo están completos.
  const viewIdx = order.indexOf(viewType);
  // Cada gecko muestra SU progreso: los de antes del activo están completos, el
  // activo va parcial, y los de DESPUÉS (p. ej. uno comprado aún sin llegar) en 0.
  const viewedWithin = viewIdx >= 0 ? geckoProgress(viewIdx) : within;
  const viewedPhase = geckoPhase(viewedWithin); // 1..3 del gecko mirado
  const viewedPct = Math.round(phaseProgress(viewedWithin) * 100);

  // Fase que se está MIRANDO (switch ‹ ›). Se resetea a la fase del gecko mirado
  // al cambiar de gecko o cuando ese gecko evoluciona (ajuste en render).
  const [viewPhase, setViewPhase] = useState(viewedPhase);
  const viewKey = `${viewType}:${viewedPhase}`;
  const [seenViewKey, setSeenViewKey] = useState(viewKey);
  if (viewKey !== seenViewKey) {
    setSeenViewKey(viewKey);
    setViewPhase(viewedPhase);
  }

  const prevPoints = useRef<number | null>(null);
  const gainTimer = useRef<number | null>(null);
  useEffect(() => {
    if (prevPoints.current === null) {
      prevPoints.current = points;
      return;
    }
    if (points > prevPoints.current && pet.eclosionado) {
      setEstado('inter'); // reproduce la interacción
      setGain(true); // muestra las flechas de aumento
      if (gainTimer.current) window.clearTimeout(gainTimer.current);
      gainTimer.current = window.setTimeout(() => setGain(false), 1400);
    }
    prevPoints.current = points;
  }, [points, pet.eclosionado]);

  // El huevo se reproduce SOLO al hacer clic (idle = primer frame quieto).
  const [eggPlaying, setEggPlaying] = useState(false);
  const [eggPlayToken, setEggPlayToken] = useState(0);
  // Días 1-2 = huevo en el nido; el día 3 nace directo (sin ruptura).
  const eggKind: EggKind = 'nest';

  // Loaders memoizados.
  const eggLoaders = useMemo(() => eggFrames(eggKind), [eggKind]);
  // Frames de la fase que se está mirando; si no hay arte, cae a fase 1.
  const idleLoaders = useMemo(() => {
    const f = geckoFrames(viewType, viewPhase, 'idle', theme);
    return f.length ? f : geckoFrames(viewType, 1, 'idle', theme);
  }, [viewType, viewPhase, theme]);
  const interLoaders = useMemo(() => {
    const f = geckoFrames(viewType, viewPhase, 'inter', theme);
    return f.length ? f : geckoFrames(viewType, 1, 'inter', theme);
  }, [viewType, viewPhase, theme]);

  // URLs: SOLO se carga el set activo (gating). Interacción se precarga al nacer.
  const eggUrls = usePetFrames(eggLoaders, phase === 'egg');
  const idleUrls = usePetFrames(idleLoaders, phase === 'born');
  const interUrls = usePetFrames(interLoaders, phase === 'born');

  // Texto del encabezado (arriba): nombre del gecko, o "Incubando"/"¡Naciendo!".
  const header =
    phase === 'born' ? geckoName(viewType) : phase === 'hatching' ? '¡Naciendo!' : 'Incubando';
  const headerClass = phase === 'born' ? 'pet-name' : 'pet-name pet-name--label';

  // --------------------------------------------------------------- NACIDO
  if (phase === 'born' && pet.tipo) {
    // En preview, nunca bloqueada: se puede mirar cualquier fase de cualquier
    // personaje con las flechas ‹ › y la colección, sin desbloquear nada real.
    const lockedView = previewMode ? false : viewPhase > viewedPhase;
    // Cualquier fase YA desbloqueada (la actual o una anterior) tiene idle e
    // interacción; las bloqueadas solo muestran silueta.
    const canInteract = !lockedView;
    const showInter = canInteract && estado === 'inter' && interUrls.length > 0;
    const frames = showInter ? interUrls : idleUrls;
    const siluetaClass = lockedView
      ? theme === 'dark'
        ? ' pet-sprite--silueta-dark'
        : ' pet-sprite--silueta'
      : '';
    return (
      <section className="pet-zone" aria-label={`Tu gecko ${geckoName(viewType)}`}>
        <button
          type="button"
          className="pet-collection-btn"
          onClick={() => setCollOpen(true)}
          aria-label="Ver tus geckos"
          title="Tus geckos"
        >
          <LayoutGrid size={18} />
        </button>
        {canPreview && (
          <button
            type="button"
            className="pet-collection-btn"
            style={{ right: 'auto', left: '0.55rem' }}
            onClick={() => setPreviewMode((v) => !v)}
            aria-pressed={previewMode}
            aria-label="Vista previa admin: ver cualquier personaje y fase"
            title={previewMode ? 'Vista previa: ON' : 'Vista previa (admin)'}
          >
            <Wrench size={18} color={previewMode ? 'var(--brand)' : undefined} />
          </button>
        )}
        <div className={headerClass}>{header}</div>
        <div className="pet-phase-nav">
          <button
            type="button"
            className="pet-phase-arrow"
            onClick={() => setViewPhase((p) => Math.max(1, p - 1))}
            disabled={viewPhase <= 1}
            aria-label="Fase anterior"
          >
            <Back size={20} />
          </button>
          <button
            type="button"
            className="pet-stage pet-stage--gecko pet-interactive"
            onClick={() => canInteract && setEstado('inter')}
            aria-label={canInteract ? 'Interactuar con tu gecko' : `Fase ${viewPhase}`}
          >
            <GeckoPlayer
              key={`${theme}-${viewPhase}-${lockedView ? 'lock' : showInter ? 'inter' : 'idle'}`}
              frames={frames}
              fps={showInter ? INTER_FPS : IDLE_FPS}
              loop={!showInter}
              onEnd={showInter ? () => setEstado('idle') : undefined}
              alt={lockedView ? `Fase ${viewPhase} bloqueada` : `Tu gecko ${viewType}`}
              className={`pet-sprite pet-sprite--gecko pet-gecko-f${viewPhase}${siluetaClass}`}
            />
          </button>
          <button
            type="button"
            className="pet-phase-arrow"
            onClick={() => setViewPhase((p) => Math.min(3, p + 1))}
            disabled={viewPhase >= 3}
            aria-label="Fase siguiente"
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="pet-phase-label">
          {viewIdx >= 0 ? `Gecko ${viewIdx + 1}/3` : 'Personaje en prueba'} · Fase {viewPhase}
          {lockedView
            ? ' · bloqueada'
            : viewType === currentType && viewPhase === viewedPhase
              ? ' · actual'
              : ''}
        </div>
        <div className="pet-caption">
          <div className="pet-streak">
            <Flame style={{ width: 16, height: 16 }} />
            {connStreak} {connStreak === 1 ? 'día' : 'días'} en Recallyah
          </div>
          {/* Barra de progreso (solo nacido) + flechas al sumar puntos. */}
          <div className="pet-progress">
            <div className="pet-progress__top">
              <span className="pet-progress__lvl">
                Fase {viewedPhase} · {Math.min(viewedWithin, MAX_POINTS)}/{phaseTarget(viewedWithin)}{' '}
                pts
              </span>
              <span className={`pet-progress__arrows ${gain ? 'show' : ''}`} aria-hidden="true">
                ▲▲▲
              </span>
            </div>
            <div className="pet-progress__track">
              <span className="pet-progress__fill" style={{ width: `${viewedPct}%` }} />
            </div>
          </div>
          {/* Reservado capa 2: fases (silueta + flechas ‹ ›) y cambio de tipo. */}
        </div>
        <GeckoCollectionSheet
          open={collOpen}
          onClose={() => setCollOpen(false)}
          unlocked={collectionUnlocked}
          progress={progressByType}
          selected={viewType}
          onSelect={(t) => {
            setViewType(t);
            setCollOpen(false);
          }}
          theme={theme}
        />
      </section>
    );
  }

  // ------------------------------------------------------- HATCHING (nace)
  // El día 3 NO muestra huevo: solo un instante de "Naciendo…" mientras el
  // server asigna el tipo (la eclosión se disparó en el efecto de arriba).
  if (phase === 'hatching') {
    return (
      <section className="pet-zone" aria-label="Tu gecko está naciendo">
        <div className={headerClass}>{header}</div>
        <div className="pet-stage" />
      </section>
    );
  }

  // ----------------------------------------------------------- HUEVO (incuba)
  const dias = Math.min(incubated, INCUBATION_DAYS);
  return (
    <section className="pet-zone" aria-label="Huevo en incubación">
      <div className={headerClass}>{header}</div>
      <button
        type="button"
        className="pet-stage pet-interactive"
        onClick={() => {
          if (!eggUrls.length) return;
          setEggPlayToken((t) => t + 1);
          setEggPlaying(true);
        }}
        aria-label="Tocar el huevo"
      >
        {eggPlaying ? (
          <GeckoPlayer
            key={`egg-${eggKind}-${eggPlayToken}`}
            frames={eggUrls}
            fps={EGG_PLAY_FPS}
            loop={false}
            onEnd={() => setEggPlaying(false)}
            alt="Huevo de gecko"
            className="pet-sprite pet-sprite--egg"
          />
        ) : eggUrls.length > 0 ? (
          <img
            src={eggUrls[0]}
            alt="Huevo de gecko"
            className="pet-sprite pet-sprite--egg"
            draggable={false}
          />
        ) : null}
      </button>
      <div className="pet-caption">
        <div className="pet-incubating">
          Día {dias} de {INCUBATION_DAYS}
        </div>
        <div className="incu-dots" aria-hidden="true">
          {Array.from({ length: INCUBATION_DAYS }, (_, i) => (
            <span key={i} className={`incu-dot ${i < dias ? 'on' : ''}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
