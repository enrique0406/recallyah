/* eslint-disable react-refresh/only-export-components -- el helper decide si se monta la intro */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useIsDark } from '@/data/theme';
import videoClaro from '@/assets/video_intro_claro.mp4';
import videoOscuro from '@/assets/video_intro_oscuro.mp4';

// Intro de marca (portado del proyecto viejo): el video se muestra CONTENIDO y
// chico, centrado sobre un fondo que COINCIDE con el fondo del propio video
// (#232323 en oscuro, blanco en claro) para que sus bordes no se noten. Se
// muestra UNA sola vez (localStorage), se puede saltar/silenciar y se omite si
// el usuario pide menos movimiento. Autoplay => arranca muteado.
const KEY = 'recallyah:intro-seen';
const MAX_MS = 9000; // tope de seguridad por si no dispara 'ended'

export function shouldShowIntro(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).has('intro')) return true;
  } catch {
    /* ignore */
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return localStorage.getItem(KEY) !== '1';
  } catch {
    return true;
  }
}

// Íconos de volumen (sin dependencias).
const MuteIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="20" height="20">
    <path d="M3 9v6h4l5 5V4L7 9H3Z" />
    <path d="M16.5 8.5 22 14M22 8.5 16.5 14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
);
const SoundIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="20" height="20">
    <path d="M3 9v6h4l5 5V4L7 9H3Z" />
    <path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
);

export default function IntroVideo({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const doneRef = useRef(false);
  const dark = useIsDark();
  const src = dark ? videoOscuro : videoClaro;

  // Bloquea el scroll del fondo mientras la intro está montada.
  useLayoutEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    setLeaving(true);
    window.setTimeout(onDone, 420); // coincide con el fade-out del CSS
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = true;
    const t = window.setTimeout(finish, MAX_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (videoRef.current) videoRef.current.muted = next;
      return next;
    });
  };

  return (
    <div
      className={`lpw-intro ${dark ? 'is-dark' : ''} ${leaving ? 'is-leaving' : ''}`}
      role="dialog"
      aria-label="Presentación de Recallyah"
    >
      <button
        type="button"
        className={`lpw-intro-mute ${muted ? '' : 'is-on'}`}
        onClick={toggleMute}
        aria-label={muted ? 'Activar sonido' : 'Silenciar'}
        title={muted ? 'Activar sonido' : 'Silenciar'}
      >
        {muted ? <MuteIcon /> : <SoundIcon />}
      </button>
      <button type="button" className="lpw-intro-skip" onClick={finish}>
        Saltar intro
      </button>
      <video
        ref={videoRef}
        className="lpw-intro-video"
        src={src}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
      />
    </div>
  );
}
