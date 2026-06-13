import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import './ry-check.css';

// Check universal multi-tap de hábitos. Se adapta según `max` (repeticiones/día):
//   max = 1      → anillo punteado; al tap se rellena con el acento + ✓.
//   max 2–10     → anillo SVG segmentado (N segmentos); cada tap enciende uno.
//   max > 10     → anillo de progreso continuo (arco proporcional n/max).
// Centro: contador "n/N" (la parte "/N" con menor opacidad). Al completar
// (n === max) el centro se rellena con el acento y muestra ✓.
//
// Solo usa tokens de tema existentes (el acento del hábito llega por prop).
// Sin dependencias: SVG inline + CSS.

export interface RyCheckProps {
  max: number;
  accent: string; // color del tag del hábito (token/hex ya existente en la app)
  value?: number; // si se pasa → controlado; si no → no controlado
  onChange?: (n: number, max: number) => void;
  onComplete?: () => void;
  size?: number; // px, por defecto 60
  className?: string;
}

const VIEW = 60;
const STROKE = 7;
const R = (VIEW - STROKE) / 2; // 26.5
const C = 2 * Math.PI * R;
const CENTER = VIEW / 2;
const GAP = 4; // separación entre segmentos (unidades de viewBox)
const LONG_PRESS_MS = 450;
const PARTICLES = 10;
const PALETTE = ['var(--ry-accent)', 'var(--streak)', 'var(--done)', 'var(--ry-accent)'];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
function buzz(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    /* ignore */
  }
}

export default function RyCheck({
  max,
  accent,
  value,
  onChange,
  onComplete,
  size = 60,
  className = '',
}: RyCheckProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(0);
  const n = clamp(isControlled ? (value as number) : internal, 0, max);
  const done = n >= max && max > 0;

  const faceRef = useRef<HTMLSpanElement>(null);
  const lpTimer = useRef<number | null>(null);
  const longFired = useRef(false);
  const floatId = useRef(0);
  const burstId = useRef(0);
  const rippleId = useRef(0);
  const [floaters, setFloaters] = useState<number[]>([]);
  const [burst, setBurst] = useState(0);
  const [ripple, setRipple] = useState(0);

  // ---- animaciones imperativas (reinician reflow para volver a disparar) ----
  function runFaceAnim(cls: 'ry-pop' | 'ry-complete'): void {
    const el = faceRef.current;
    if (!el) return;
    el.classList.remove('ry-pop', 'ry-complete');
    void el.offsetWidth; // fuerza reflow → la animación reinicia
    el.classList.add(cls);
  }
  function emitPlusOne(): void {
    const id = ++floatId.current;
    setFloaters((f) => [...f, id]);
    window.setTimeout(() => setFloaters((f) => f.filter((x) => x !== id)), 600);
  }
  function emitBurst(): void {
    const id = ++burstId.current;
    setBurst(id);
    window.setTimeout(() => setBurst((b) => (b === id ? 0 : b)), 720);
  }
  function emitRipple(): void {
    const id = ++rippleId.current;
    setRipple(id);
    window.setTimeout(() => setRipple((r) => (r === id ? 0 : r)), 460);
  }

  // ---- cambio de valor (única vía de mutación) ----
  function commit(next: number, viaInc: boolean): void {
    const clamped = clamp(next, 0, max);
    if (clamped === n) return; // nunca pasa de 0 ni de max
    if (!isControlled) setInternal(clamped);
    onChange?.(clamped, max);
    buzz();

    const completing = viaInc && clamped === max;
    if (!prefersReducedMotion()) {
      runFaceAnim(completing ? 'ry-complete' : 'ry-pop');
      emitRipple();
      if (viaInc) emitPlusOne();
      if (completing) emitBurst();
    }
    if (completing) onComplete?.();
  }

  // ---- interacción puntero: tap = +1, long-press = −1 ----
  function onPointerDown(e: PointerEvent<HTMLButtonElement>): void {
    if (e.button !== undefined && e.button !== 0) return;
    longFired.current = false;
    lpTimer.current = window.setTimeout(() => {
      longFired.current = true;
      commit(n - 1, false); // deshacer
    }, LONG_PRESS_MS);
  }
  function clearLp(): void {
    if (lpTimer.current != null) {
      clearTimeout(lpTimer.current);
      lpTimer.current = null;
    }
  }
  // Tap: si ya está completo, un toque lo QUITA (vuelve a 0); si no, suma +1.
  function tap(): void {
    if (max > 0 && n >= max) commit(0, false);
    else commit(n + 1, true);
  }
  function onPointerUp(): void {
    clearLp();
    if (!longFired.current) tap();
  }
  function onPointerLeave(): void {
    clearLp(); // el puntero salió → cancela long-press, no suma
  }

  // ---- teclado: Enter/Espacio = tap (toggle al completar), ↑ suma, ↓ resta ----
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>): void {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      tap();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      commit(n + 1, true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      commit(n - 1, false);
    }
  }

  const variant = max <= 1 ? 'simple' : max <= 10 ? 'segmented' : 'continuous';

  // geometría de los anillos
  const segLen = C / max;
  const dash = Math.max(0.5, segLen - GAP);
  const trackDash = `${dash} ${GAP}`;
  const fillDash =
    (n > 0 ? Array.from({ length: n }, () => `${dash} ${GAP}`).join(' ') : '0') + ` 0 ${C}`;
  const contFill = `${C * (n / Math.max(1, max))} ${C}`;
  const discR = variant === 'simple' ? 28 : 21;

  const rootStyle = {
    ['--ry-size']: `${size}px`,
    ['--ry-accent']: accent,
  } as CSSProperties;

  return (
    <button
      type="button"
      className={`rycheck ${done ? 'is-done' : ''} ${n === 0 ? 'is-zero' : ''} ${className}`.trim()}
      style={rootStyle}
      role="spinbutton"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={n}
      aria-label={`Progreso ${n} de ${max}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerLeave}
      onKeyDown={onKeyDown}
    >
      <span className="rycheck__face" ref={faceRef}>
        <svg className="rycheck__svg" viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
          <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
            {variant === 'simple' ? (
              <circle
                className="rycheck__simple"
                cx={CENTER}
                cy={CENTER}
                r={R}
                fill="none"
                strokeWidth={STROKE}
                strokeLinecap="round"
              />
            ) : variant === 'segmented' ? (
              <>
                <circle
                  className="rycheck__track"
                  cx={CENTER}
                  cy={CENTER}
                  r={R}
                  fill="none"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  strokeDasharray={trackDash}
                />
                <circle
                  className="rycheck__fill"
                  cx={CENTER}
                  cy={CENTER}
                  r={R}
                  fill="none"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  strokeDasharray={fillDash}
                />
              </>
            ) : (
              <>
                <circle
                  className="rycheck__track"
                  cx={CENTER}
                  cy={CENTER}
                  r={R}
                  fill="none"
                  strokeWidth={STROKE}
                />
                <circle
                  className="rycheck__fill"
                  cx={CENTER}
                  cy={CENTER}
                  r={R}
                  fill="none"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  strokeDasharray={contFill}
                />
              </>
            )}
          </g>

          {done && (
            <g className="rycheck__check">
              <circle cx={CENTER} cy={CENTER} r={discR} className="rycheck__disc" />
              {/* brillo glossy: realce claro arriba del disco */}
              <ellipse
                cx={CENTER}
                cy={CENTER - discR * 0.32}
                rx={discR * 0.62}
                ry={discR * 0.4}
                className="rycheck__gloss"
              />
              <path
                d="M21 30.5l5.5 5.5L39 23"
                fill="none"
                stroke="var(--on-accent)"
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
              />
            </g>
          )}
        </svg>

        {!done && max > 1 && (
          <span className="rycheck__count" aria-hidden="true">
            <b>{n}</b>
            <i>/{max}</i>
          </span>
        )}
      </span>

      {/* ripple en cada tap */}
      {ripple !== 0 && <span key={ripple} className="rycheck__ripple" aria-hidden="true" />}

      {/* "+1" flotante */}
      {floaters.map((id) => (
        <span key={id} className="rycheck__plus" aria-hidden="true">
          +1
        </span>
      ))}

      {/* burst de partículas + halo al completar */}
      {burst !== 0 && (
        <span className="rycheck__burst" aria-hidden="true">
          <span className="rycheck__halo" />
          {Array.from({ length: PARTICLES }, (_, i) => {
            const ang = (i / PARTICLES) * 2 * Math.PI + (i % 2) * 0.22;
            const dist = size * 0.34 + (i % 3) * (size * 0.07);
            const scale = i % 3 === 0 ? 1.25 : i % 3 === 1 ? 0.7 : 1;
            const style = {
              ['--tx']: `${Math.cos(ang) * dist}px`,
              ['--ty']: `${Math.sin(ang) * dist}px`,
              ['--ps']: scale,
              background: PALETTE[i % PALETTE.length],
            } as CSSProperties;
            return <span key={`${burst}-${i}`} className="rycheck__particle" style={style} />;
          })}
        </span>
      )}
    </button>
  );
}
