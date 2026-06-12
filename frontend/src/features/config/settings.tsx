import { useState, type FC } from 'react';
import { ACCENTS, useTheme, type ThemeMode } from '@/data/theme';
import { isSoundMuted, setSoundMuted } from '@/data/sound';
import {
  Check,
  FileText,
  Lock,
  Moon,
  Palette,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  SunMoon,
  User,
  Volume2,
} from '@/shared/ui/icons';
import lagartoPerfil from '@/assets/lagarto-perfil.png';
import { getUser, signOut, signOutOtherSessions } from '@/data/auth';
import { useStore } from '@/data/store';
import { notifyError, notifySuccess } from '@/shared/ui/toast';
import { openProCheckout } from '@/shared/pro';

const MODES: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Claro', Icon: Sun },
  { id: 'dark', label: 'Oscuro', Icon: Moon },
  { id: 'system', label: 'Sistema', Icon: SunMoon },
];

// --- Secciones reutilizables (las usa el menú flotante de escritorio en modales
//     y la pantalla apilada de móvil). Cada una es autónoma con su estado. ---

export function ProfileSection() {
  const { name, setName } = useTheme();
  return (
    <div className="cfg-profile">
      <div className="cfg-avatar">
        <img src={lagartoPerfil} alt="Perfil" />
      </div>
      <input
        className="tag-input"
        placeholder="Tu nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </div>
  );
}

export function ThemeSection() {
  const { accentId, mode, setAccent, setMode } = useTheme();
  const current = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  return (
    <>
      <div className="cfg-seg">
        {MODES.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`cfg-seg__btn ${mode === id ? 'on' : ''}`}
            onClick={() => setMode(id)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      <div className="cfg-sub">Color de acento</div>
      <div className="cfg-swatches">
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            className={`cfg-swatch ${accentId === a.id ? 'on' : ''}`}
            style={{ background: a.value }}
            onClick={() => setAccent(a.id)}
            title={a.name}
            aria-label={`Acento ${a.name}`}
          >
            {accentId === a.id && <Check size={16} color="#fff" />}
          </button>
        ))}
      </div>
      <div className="cfg-hint">
        Acento actual: <b>{current.name}</b>
      </div>
    </>
  );
}

export function SoundSection() {
  const [soundOn, setSoundOn] = useState(!isSoundMuted());
  return (
    <div className="toggle-row">
      <span className="lbl">Sonido al palomear</span>
      <button
        className={`switch ${soundOn ? 'on' : ''}`}
        onClick={() => {
          const next = !soundOn;
          setSoundOn(next);
          setSoundMuted(!next);
        }}
        aria-pressed={soundOn}
        aria-label="Sonido al palomear"
      >
        <span className="knob" />
      </button>
    </div>
  );
}

export function PlanSection() {
  return (
    <div className="cfg-plan">
      <div className="cfg-plan__head">
        <span className="cfg-plan__badge">Gratis</span>
        <span className="cfg-plan__now">Tu plan actual</span>
      </div>
      <p className="cfg-plan__text">
        Con <b>Pro</b>: rutinas y hábitos ilimitados, IA por voz sin límites, tu gecko a tope y
        acceso anticipado a lo nuevo.
      </p>
      <button className="cfg-pro-btn" onClick={openProCheckout}>
        Mejorar a Pro · $3.99 / mes
      </button>
    </div>
  );
}

export function AccountSection() {
  const reset = useStore((s) => s.reset);
  const user = getUser();
  const [revoking, setRevoking] = useState(false);

  const cerrarSesion = () => {
    void signOut();
    reset();
  };
  const cerrarOtrasSesiones = () => {
    if (revoking) return;
    setRevoking(true);
    signOutOtherSessions()
      .then(() => notifySuccess('Cerramos las sesiones de otros dispositivos.'))
      .catch(() => notifyError('No se pudo cerrar las otras sesiones.'))
      .finally(() => setRevoking(false));
  };

  return (
    <>
      <p className="cfg-text">
        <User size={16} />{' '}
        <span>
          Sesión iniciada como <b>{user?.email ?? '—'}</b>.
        </span>
      </p>
      <button className="btn-ghost" onClick={cerrarSesion}>
        Cerrar sesión
      </button>
      <button className="btn-ghost" onClick={cerrarOtrasSesiones} disabled={revoking}>
        {revoking ? 'Cerrando…' : 'Cerrar sesión en otros dispositivos'}
      </button>
    </>
  );
}

// Ítems que abren un MODAL (escritorio) o una card apilada (móvil).
export const MODAL_SECTIONS: {
  key: string;
  label: string;
  Icon: typeof Sun;
  Component: FC;
  mobileHeading: boolean;
}[] = [
  { key: 'perfil', label: 'Perfil', Icon: User, Component: ProfileSection, mobileHeading: true },
  { key: 'tema', label: 'Tema', Icon: Palette, Component: ThemeSection, mobileHeading: true },
  { key: 'sonido', label: 'Sonido', Icon: Volume2, Component: SoundSection, mobileHeading: false },
  { key: 'plan', label: 'Plan', Icon: Sparkles, Component: PlanSection, mobileHeading: true },
  { key: 'cuenta', label: 'Cuenta', Icon: Settings, Component: AccountSection, mobileHeading: true },
];

// Ítems LEGALES: abren su página completa (no modal).
export const LEGAL_SECTIONS: { key: string; label: string; Icon: typeof Sun; to: string }[] = [
  { key: 'privacidad', label: 'Política de Privacidad', Icon: Lock, to: '/legal/privacidad' },
  { key: 'terminos', label: 'Términos y Condiciones', Icon: FileText, to: '/legal/terminos' },
  { key: 'reembolsos', label: 'Política de Reembolsos', Icon: Receipt, to: '/legal/reembolsos' },
];
