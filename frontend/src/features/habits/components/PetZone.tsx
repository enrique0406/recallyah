import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/data/store';
import {
  connectionStreak,
  fulfilledDayCount,
  geckoName,
  INCUBATION_DAYS,
  petPoints,
  POINTS_PER_LEVEL,
} from '@/domain/pet';
import { eggFrames, geckoFrames, type EggKind, type PetTheme } from '@/data/petFrames';
import { useIsDark } from '@/data/theme';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import { Flame } from '@/shared/ui/icons';
import GeckoPlayer from '@/features/habits/components/GeckoPlayer';

// FPS como en PR: idle más lento, interacción más viva.
const IDLE_FPS = 7;
const INTER_FPS = 11;
const EGG_PLAY_FPS = 9;
const EGG_BREAK_FPS = 8;

// Huevo por día de incubación: día 1 → nido, día 2 → jump. (Día 3 = break/nace.)
function eggKindForDays(fulfilled: number): EggKind {
  return fulfilled >= 2 ? 'idle' : 'nest';
}

// Zona protagonista de la mascota, arriba de la pantalla de Hábitos.
export default function PetZone() {
  const items = useStore((s) => s.items);
  const completions = useStore((s) => s.completions);
  const appDays = useStore((s) => s.appDays);
  const pet = useStore((s) => s.pet);
  const hatchPet = useStore((s) => s.hatchPet);

  const isDark = useIsDark();
  const theme: PetTheme = isDark ? 'dark' : 'light';

  // Días cumplidos acumulados (a prueba de fallos) = contador de incubación.
  const fulfilled = useMemo(
    () => fulfilledDayCount(items, completions),
    [items, completions],
  );
  // Racha de CONEXIÓN (días seguidos abriendo la app).
  const connStreak = useMemo(() => connectionStreak(appDays), [appDays]);
  // Puntos de progreso (placeholder: hábitos completados).
  const points = useMemo(() => petPoints(items, completions), [items, completions]);
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
  const levelPct = Math.round(((points % POINTS_PER_LEVEL) / POINTS_PER_LEVEL) * 100);

  // Fase de UI, DERIVADA. Al terminar el egg-break, hatchPet() → 'born'.
  const phase: 'egg' | 'breaking' | 'born' = pet.eclosionado
    ? 'born'
    : fulfilled >= INCUBATION_DAYS
      ? 'breaking'
      : 'egg';

  // Estado del gecko nacido + flechas de "subió de progreso".
  const [estado, setEstado] = useState<'idle' | 'inter'>('idle');
  const [gain, setGain] = useState(false);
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
  const eggKind = eggKindForDays(fulfilled);

  // Loaders memoizados.
  const eggLoaders = useMemo(() => eggFrames(eggKind), [eggKind]);
  const eggBreakLoaders = useMemo(() => eggFrames('break'), []);
  const idleLoaders = useMemo(
    () => geckoFrames(pet.tipo, 1, 'idle', theme),
    [pet.tipo, theme],
  );
  const interLoaders = useMemo(
    () => geckoFrames(pet.tipo, 1, 'inter', theme),
    [pet.tipo, theme],
  );

  // URLs: SOLO se carga el set activo (gating). Interacción se precarga al nacer.
  const eggUrls = usePetFrames(eggLoaders, phase === 'egg');
  const eggBreakUrls = usePetFrames(eggBreakLoaders, phase === 'breaking');
  const idleUrls = usePetFrames(idleLoaders, phase === 'born');
  const interUrls = usePetFrames(interLoaders, phase === 'born');

  // Texto del encabezado (arriba): nombre del gecko, o "Incubando"/"¡Naciendo!".
  const header =
    phase === 'born' ? geckoName(pet.tipo) : phase === 'breaking' ? '¡Naciendo!' : 'Incubando';
  const headerClass = phase === 'born' ? 'pet-name' : 'pet-name pet-name--label';

  // --------------------------------------------------------------- NACIDO
  if (phase === 'born' && pet.tipo) {
    const showInter = estado === 'inter' && interUrls.length > 0;
    const frames = showInter ? interUrls : idleUrls;
    return (
      <section className="pet-zone" aria-label={`Tu gecko ${geckoName(pet.tipo)}`}>
        <div className={headerClass}>{header}</div>
        <button
          type="button"
          className="pet-stage pet-interactive"
          onClick={() => setEstado('inter')}
          aria-label="Interactuar con tu gecko"
        >
          <GeckoPlayer
            key={`${theme}-${showInter ? 'inter' : 'idle'}`}
            frames={frames}
            fps={showInter ? INTER_FPS : IDLE_FPS}
            loop={!showInter}
            onEnd={showInter ? () => setEstado('idle') : undefined}
            alt={`Tu gecko ${pet.tipo}`}
            className="pet-sprite"
          />
        </button>
        <div className="pet-caption">
          <div className="pet-streak">
            <Flame style={{ width: 16, height: 16 }} />
            {connStreak} {connStreak === 1 ? 'día' : 'días'} en la app
          </div>
          {/* Barra de progreso (solo nacido) + flechas al sumar puntos. */}
          <div className="pet-progress">
            <div className="pet-progress__top">
              <span className="pet-progress__lvl">Nivel {level}</span>
              <span className={`pet-progress__arrows ${gain ? 'show' : ''}`} aria-hidden="true">
                ▲▲▲
              </span>
            </div>
            <div className="pet-progress__track">
              <span className="pet-progress__fill" style={{ width: `${levelPct}%` }} />
            </div>
          </div>
          {/* Reservado capa 2: fases (silueta + flechas ‹ ›) y cambio de tipo. */}
        </div>
      </section>
    );
  }

  // ------------------------------------------------------- BREAKING (nace)
  if (phase === 'breaking') {
    return (
      <section className="pet-zone" aria-label="El huevo está eclosionando">
        <div className={headerClass}>{header}</div>
        <div className="pet-stage">
          <GeckoPlayer
            key="egg-break"
            frames={eggBreakUrls}
            fps={EGG_BREAK_FPS}
            loop={false}
            onEnd={() => hatchPet()}
            alt="El huevo se rompe"
            className="pet-sprite pet-sprite--egg"
          />
        </div>
      </section>
    );
  }

  // ----------------------------------------------------------- HUEVO (incuba)
  const dias = Math.min(fulfilled, INCUBATION_DAYS);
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
