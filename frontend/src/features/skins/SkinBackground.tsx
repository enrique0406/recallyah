import type { CSSProperties, ReactNode } from 'react';
import { hsl } from './derive';
import type { FixedSkin, Skin, TintableSkin } from './types';

// Fondo del skin sobre una tarjeta de evento. A DIFERENCIA del móvil (que traduce
// la spec CSS a react-native-svg), en web seguimos la spec `prompt-skins-recallyah`
// AL PIE: CSS puro —degradados, repeating-linear-gradient, radial-gradient— que
// renderiza nítido y anima gratis. SVG solo donde hace falta trazo vectorial
// (grieta de kintsugi, plomo del vitral). Los tres animados (holográfico foil,
// titanio sheen, constelación titileo) usan @keyframes CSS y respetan
// prefers-reduced-motion (ver .skin-anim-* en index.css).

// Capa que llena la card. `anim` agrega la clase de animación.
function Fill(style: CSSProperties, key?: string | number, anim?: string): ReactNode {
  return (
    <span
      key={key}
      className={anim}
      style={{ position: 'absolute', inset: 0, ...style }}
    />
  );
}

function tint(skin: TintableSkin, hue: number) {
  return (k: string) => hsl(hue, skin.stops[k]);
}

function layers(skin: Skin, hue: number): ReactNode {
  switch (skin.id) {
    // ---------------------------------------------------------- Libreta -----
    case 'libreta': {
      const c = tint(skin as TintableSkin, hue);
      const hole = c('hole');
      return (
        <>
          {Fill({ background: c('paper') }, 'base')}
          {/* Renglones cada 20px, offset vertical 13px. */}
          {Fill(
            {
              background: `repeating-linear-gradient(to bottom, transparent 0 19px, ${c('rule')} 19px 20px)`,
              backgroundPosition: '0 13px',
            },
            'rules',
          )}
          {/* Línea de margen a 30px. */}
          {Fill({ left: 30, width: 1.5, background: c('margin') }, 'margin')}
          {/* 3 agujeros de argolla a 11px del borde. */}
          {[0.28, 0.5, 0.72].map((y, i) =>
            Fill(
              {
                left: 7,
                top: `calc(${y * 100}% - 4px)`,
                width: 8,
                height: 8,
                borderRadius: 999,
                background: hole,
              },
              `hole${i}`,
            ),
          )}
        </>
      );
    }

    // ---------------------------------------------------------- Medalla -----
    case 'medalla': {
      const c = tint(skin as TintableSkin, hue);
      return (
        <>
          {Fill({ background: `linear-gradient(160deg, ${c('g1')}, ${c('g2')} 60%, ${c('g3')})` }, 'base')}
          {/* Guilloché: dos familias de diagonales 45° / −45°, 1px cada 8px. */}
          {Fill({ background: `repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 1px, transparent 1px 8px)` }, 'g1')}
          {Fill({ background: `repeating-linear-gradient(-45deg, rgba(0,0,0,0.09) 0 1px, transparent 1px 8px)` }, 'g2')}
          {/* Brillo desbordado arriba-izquierda. */}
          {Fill({ left: -59, top: -59, width: 118, height: 118, inset: 'auto', borderRadius: 999, background: 'rgba(255,255,255,0.17)' }, 'shine')}
        </>
      );
    }

    // ------------------------------------------------------------- Neón -----
    case 'neon': {
      const c = tint(skin as TintableSkin, hue);
      const grid = c('grid');
      return (
        <>
          {Fill({ background: c('fondo') }, 'base')}
          {Fill(
            {
              background:
                `repeating-linear-gradient(to right, ${grid} 0 1px, transparent 1px 17px),` +
                `repeating-linear-gradient(to bottom, ${grid} 0 1px, transparent 1px 17px)`,
            },
            'grid',
          )}
          {/* Glow inferior-izquierdo. */}
          {Fill({ left: -67, top: 'auto', bottom: -67, width: 135, height: 135, inset: 'auto', borderRadius: 999, background: `radial-gradient(circle, ${c('glow')}, transparent 70%)` }, 'glow')}
        </>
      );
    }

    // ------------------------------------------------------- Constelación ----
    case 'constelacion': {
      const c = tint(skin as TintableSkin, hue);
      const stars = [
        { x: '22%', y: '30%', r: 3, color: c('label'), dur: 2.4, delay: 0 },
        { x: '70%', y: '22%', r: 2.6, color: '#ffffff', dur: 3.1, delay: 0.4 },
        { x: '55%', y: '60%', r: 3.4, color: c('star'), dur: 2.8, delay: 0.9 },
      ];
      return (
        <>
          {Fill({ background: `linear-gradient(170deg, ${c('g1')}, ${c('g2')} 55%, ${c('g3')})` }, 'base')}
          {/* Halo lunar inferior-derecho. */}
          {Fill({ right: -52, bottom: -52, top: 'auto', left: 'auto', inset: 'auto', width: 105, height: 105, borderRadius: 999, background: `radial-gradient(circle, ${c('halo')}, transparent 70%)` }, 'halo')}
          {stars.map((s, i) => (
            <span
              key={`star${i}`}
              className="skin-anim-twinkle"
              style={{
                position: 'absolute',
                left: s.x,
                top: s.y,
                width: s.r * 2,
                height: s.r * 2,
                marginLeft: -s.r,
                marginTop: -s.r,
                borderRadius: 999,
                background: s.color,
                animationDuration: `${s.dur}s`,
                animationDelay: `${s.delay}s`,
              }}
            />
          ))}
        </>
      );
    }

    // --------------------------------------------------------- Holográfico ---
    case 'holografico': {
      const p = (skin as FixedSkin).palette;
      return (
        <>
          {Fill(
            { background: `linear-gradient(110deg, ${p.c1}, ${p.c2}, ${p.c3}, ${p.c4}, ${p.c5})` },
            'foil',
            'skin-anim-foil',
          )}
        </>
      );
    }

    // ---------------------------------------------------------- Kintsugi ----
    case 'kintsugi': {
      const p = (skin as FixedSkin).palette;
      // Grieta en zigzag + 2 ramas, doble trazo (oro grueso + reflejo fino).
      const d = 'M0,14 L20,28 L42,10 L63,26 L82,12 L100,24';
      const branchA = 'M42,10 L50,0';
      const branchB = 'M63,26 L70,38';
      return (
        <>
          {Fill({ background: `linear-gradient(150deg, ${p.bg1}, ${p.bg2} 40%, ${p.bg3})` }, 'base')}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          >
            {[branchA, branchB, d].map((path, i) => (
              <g key={i}>
                <path d={path} stroke={p.crackDark} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <path d={path} stroke={p.crackLight} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
        </>
      );
    }

    // ------------------------------------------------------------ Vitral ----
    case 'vitral': {
      const p = (skin as FixedSkin).palette;
      const polys: { pts: string; c: string }[] = [
        { pts: '0,0 42,0 30,32 0,26', c: p.p1 },
        { pts: '42,0 100,0 100,22 58,30 30,32', c: p.p2 },
        { pts: '0,26 30,32 22,60 0,60', c: p.p4 },
        { pts: '30,32 58,30 52,60 22,60', c: p.p3 },
        { pts: '58,30 100,22 100,44 74,60 52,60', c: p.p6 },
        { pts: '100,44 100,60 74,60', c: p.p5 },
      ];
      return (
        <>
          {Fill({ background: p.base }, 'base')}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 60"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          >
            {polys.map((pl, i) => (
              <polygon key={i} points={pl.pts} fill={pl.c} stroke={p.lead} strokeWidth={3.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {/* Brillo de vidrio (luz arriba-izquierda → sombra tenue). */}
          {Fill({ background: 'linear-gradient(145deg, rgba(255,255,255,0.5), rgba(255,255,255,0) 50%, rgba(0,0,0,0.08))' }, 'light')}
        </>
      );
    }

    // ----------------------------------------------------------- Titanio ----
    case 'titanio': {
      const p = (skin as FixedSkin).palette;
      // Reflejo CROMO vertical (claro→brillo→horizonte oscuro→claro) + sheen que
      // barre. Sin líneas de cepillado (rechazadas antes por feas).
      return (
        <>
          {Fill(
            {
              background:
                `linear-gradient(180deg, ${p.g1} 0%, ${p.g2} 42%, ${p.g3} 50%, ${p.g4} 53%, ${p.g5} 70%, ${p.g6} 100%)`,
            },
            'base',
          )}
          {/* Franja de brillo diagonal que cruza. */}
          <span
            className="skin-anim-sheen"
            style={{
              position: 'absolute',
              top: '-30%',
              left: 0,
              height: '160%',
              width: 60,
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)',
            }}
          />
        </>
      );
    }

    default:
      return null;
  }
}

/** Fondo del skin, llenando el contenedor posicionado del padre. */
export function SkinBackground({ skin, hue, className }: { skin: Skin; hue: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 'inherit' }}
    >
      {layers(skin, hue)}
    </span>
  );
}
