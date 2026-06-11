import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ACCENTS, useTheme, type ThemeMode } from '@/data/theme';
import { isSoundMuted, setSoundMuted } from '@/data/sound';
import {
  Back,
  Check,
  ChevronRight,
  FileText,
  Globe,
  Lock,
  Moon,
  Shield,
  Sun,
  SunMoon,
  User,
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

export default function ConfigScreen() {
  const navigate = useNavigate();
  const { accentId, mode, name, gender, setAccent, setMode, setName, setGender } = useTheme();
  const current = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  const [soundOn, setSoundOn] = useState(!isSoundMuted());
  const reset = useStore((s) => s.reset);
  const user = getUser();
  const [revoking, setRevoking] = useState(false);

  const cerrarSesion = () => {
    void signOut();
    reset();
  };

  // Cierra las sesiones de los OTROS dispositivos; este queda activo.
  const cerrarOtrasSesiones = () => {
    if (revoking) return;
    setRevoking(true);
    signOutOtherSessions()
      .then(() => notifySuccess('Cerramos las sesiones de otros dispositivos.'))
      .catch(() => notifyError('No se pudo cerrar las otras sesiones.'))
      .finally(() => setRevoking(false));
  };

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">Configuración</div>
      </header>

      {/* Perfil */}
      <div className="section">
        <h4>Perfil</h4>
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

        <div className="cfg-sub">Género</div>
        <div className="cfg-seg">
          <button
            className={`cfg-seg__btn ${gender === 'f' ? 'on' : ''}`}
            onClick={() => setGender(gender === 'f' ? null : 'f')}
          >
            Mujer
          </button>
          <button
            className={`cfg-seg__btn ${gender === 'm' ? 'on' : ''}`}
            onClick={() => setGender(gender === 'm' ? null : 'm')}
          >
            Hombre
          </button>
        </div>
        <div className="cfg-hint">Influye en qué gecko es más probable al nacer.</div>
      </div>

      {/* Tema */}
      <div className="section">
        <h4>Tema</h4>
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
      </div>

      {/* Sonido */}
      <div className="section">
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
      </div>

      {/* Plan */}
      <div className="section">
        <h4>Plan</h4>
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
      </div>

      {/* Cuenta */}
      <div className="section">
        <h4>Cuenta</h4>
        <p className="cfg-text">
          <User size={16} /> <span>Sesión iniciada como <b>{user?.email ?? '—'}</b>.</span>
        </p>
        <button className="btn-ghost" onClick={cerrarSesion}>
          Cerrar sesión
        </button>
        <button className="btn-ghost" onClick={cerrarOtrasSesiones} disabled={revoking}>
          {revoking ? 'Cerrando…' : 'Cerrar sesión en otros dispositivos'}
        </button>
      </div>

      {/* Privacidad */}
      <div className="section">
        <h4>Privacidad</h4>
        <p className="cfg-text">
          <Shield size={16} />{' '}
          <span>
            Tus rutinas, hábitos y notas se guardan en <b>tu cuenta</b> y se sincronizan con el
            servidor. Recallyah necesita conexión a internet para funcionar.
          </span>
        </p>
        <p className="cfg-text">
          <Globe size={16} /> No se comparten datos con terceros. Sin analítica ni publicidad.
        </p>
      </div>

      {/* Políticas */}
      <div className="section">
        <h4>Políticas</h4>
        <button className="cfg-link" onClick={() => navigate('/legal/privacidad')}>
          <Lock size={16} />
          <span>Política de Privacidad</span>
          <ChevronRight size={16} className="cfg-link__chev" />
        </button>
        <button className="cfg-link" onClick={() => navigate('/legal/terminos')}>
          <FileText size={16} />
          <span>Términos y Condiciones</span>
          <ChevronRight size={16} className="cfg-link__chev" />
        </button>
        <p className="cfg-text cfg-muted">Recallyah · versión 1.0</p>
      </div>
    </div>
  );
}
