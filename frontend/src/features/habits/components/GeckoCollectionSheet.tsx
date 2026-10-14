import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import type { GeckoType } from '@/domain/types';
import { geckoName, GECKO_SPAN } from '@/domain/pet';
import { geckoFrames, type PetTheme } from '@/data/petFrames';
import { usePetFrames } from '@/features/habits/hooks/usePetFrames';
import { X, Lock } from '@/shared/ui/icons';

const TYPES: GeckoType[] = ['mago', 'ninja', 'princesa'];
// Cuarto personaje en prueba visual: SIEMPRE desbloqueado, sin progreso ni
// puntos reales — solo para ver si el arte encaja en la sección de fases.
// No entra a GECKO_SEQUENCE ni a la tienda todavía.
const PREVIEW_TYPE: GeckoType = 'duende';
// Slots "próximamente": completan la grilla a 3×4 (12 cuadros) con candado.
const COMING_SOON = 8;

// Cuadro bloqueado (gecko futuro): candado, sin arte.
function LockedSlot() {
  return (
    <div className="gecko-tile locked gecko-tile--soon" aria-label="Próximamente">
      <div className="gecko-tile__art">
        <Lock className="gecko-tile__lock" size={26} />
      </div>
      <div className="gecko-tile__name">???</div>
    </div>
  );
}

// Un cuadro de la colección: el desbloqueado a color; los demás en SILUETA
// (filtro brightness(0) en CSS). Usa el primer frame idle (fase 1).
function GeckoTile({
  tipo,
  unlocked,
  points,
  selected,
  onSelect,
  theme,
  enabled,
}: {
  tipo: GeckoType;
  unlocked: boolean;
  points: number | undefined; // puntos de ESE gecko (undefined si bloqueado)
  selected: boolean;
  onSelect: (t: GeckoType) => void;
  theme: PetTheme;
  enabled: boolean;
}) {
  const loaders = useMemo(() => {
    const f = geckoFrames(tipo, 1, 'idle', theme);
    return f.length ? [f[0]] : [];
  }, [tipo, theme]);
  const urls = usePetFrames(loaders, enabled);
  const src = urls[0];
  const pct = points != null ? Math.round((Math.min(points, GECKO_SPAN) / GECKO_SPAN) * 100) : 0;

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={() => onSelect(tipo)}
      className={`gecko-tile ${unlocked ? 'unlocked' : 'locked'} ${
        selected ? 'selected' : ''
      } ${theme === 'dark' ? 'gecko-tile--dark' : ''}`.trim()}
      aria-label={unlocked ? `Ver ${geckoName(tipo)}` : 'Bloqueado'}
    >
      <div className="gecko-tile__art">
        {src && <img src={src} alt="" className="gecko-tile__img" draggable={false} />}
      </div>
      <div className="gecko-tile__name">{unlocked ? geckoName(tipo) : '???'}</div>
      {unlocked && points != null && (
        <div className="gecko-tile__progress" title={`${Math.min(points, GECKO_SPAN)}/${GECKO_SPAN} pts`}>
          <div className="gecko-tile__bar">
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="gecko-tile__pts">
            {Math.min(points, GECKO_SPAN)}/{GECKO_SPAN}
          </span>
        </div>
      )}
    </button>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  unlocked: GeckoType[]; // geckos ya desbloqueados (el resto, silueta)
  progress: Partial<Record<GeckoType, number>>; // puntos acumulados por gecko
  selected: GeckoType; // gecko que se está mirando
  onSelect: (t: GeckoType) => void;
  theme: PetTheme;
}

export default function GeckoCollectionSheet({
  open,
  onClose,
  unlocked,
  progress,
  selected,
  onSelect,
  theme,
}: Props) {
  const contenido = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grip" />
            <div className="sheet-head">
              <span className="sheet-title">Tus geckos</span>
              <button className="sheet-x" onClick={onClose} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            <div className="gecko-grid">
              {TYPES.map((t) => (
                <GeckoTile
                  key={t}
                  tipo={t}
                  unlocked={unlocked.includes(t)}
                  points={progress[t]}
                  selected={selected === t}
                  onSelect={onSelect}
                  theme={theme}
                  enabled={open}
                />
              ))}
              <GeckoTile
                key={PREVIEW_TYPE}
                tipo={PREVIEW_TYPE}
                unlocked
                points={undefined}
                selected={selected === PREVIEW_TYPE}
                onSelect={onSelect}
                theme={theme}
                enabled={open}
              />
              {Array.from({ length: COMING_SOON }).map((_, i) => (
                <LockedSlot key={`soon-${i}`} />
              ))}
            </div>

            <p className="cfg-muted" style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
              Tocá un gecko para verlo. Al sumar puntos el display vuelve al que estás
              completando. Los bloqueados se muestran en silueta.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  // Portalizado a <body>: si no, el sheet queda atrapado en el contexto de
  // apilamiento de PetZone (transforms de framer-motion) y la lista de hábitos le
  // pinta encima. Igual que TimePicker.
  return typeof document !== 'undefined' ? createPortal(contenido, document.body) : null;
}
