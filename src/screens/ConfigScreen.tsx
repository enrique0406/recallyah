import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ACCENTS, useTheme, type ThemeMode } from '../data/theme';
import { isSoundMuted, setSoundMuted } from '../data/sound';
import { Back, Check, Globe, Moon, Shield, Sun, SunMoon, Trash, User } from '../components/icons';
import lagartoPerfil from '../assets/lagarto-perfil.png';

const MODES: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Claro', Icon: Sun },
  { id: 'dark', label: 'Oscuro', Icon: Moon },
  { id: 'system', label: 'Sistema', Icon: SunMoon },
];

export default function ConfigScreen() {
  const navigate = useNavigate();
  const { accentId, mode, name, setAccent, setMode, setName } = useTheme();
  const current = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  const [soundOn, setSoundOn] = useState(!isSoundMuted());

  const borrarTodo = () => {
    if (window.confirm('¿Borrar todas las rutinas, hábitos y notas? No se puede deshacer.')) {
      localStorage.removeItem('recallyah:v1');
      window.location.reload();
    }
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

      {/* Privacidad */}
      <div className="section">
        <h4>Privacidad</h4>
        <p className="cfg-text">
          <Shield size={16} /> Recallyah es <b>local-first</b>: tus rutinas, hábitos y notas se
          guardan solo en este dispositivo (almacenamiento del navegador). No hay cuentas, ni
          servidores, ni seguimiento.
        </p>
        <p className="cfg-text">
          <Globe size={16} /> No se envía ningún dato a terceros. Sin analítica ni publicidad.
        </p>
        <button className="btn-ghost danger-text" onClick={borrarTodo}>
          <Trash size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          Borrar todos los datos
        </button>
      </div>

      {/* Políticas */}
      <div className="section">
        <h4>Políticas</h4>
        <p className="cfg-text">
          <User size={16} /> Términos de uso: app personal de organización, sin garantías. Vos sos
          dueño de tu contenido.
        </p>
        <p className="cfg-text cfg-muted">Recallyah · versión 1.0 · hecho local-first.</p>
      </div>
    </div>
  );
}
