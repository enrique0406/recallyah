import { useNavigate } from 'react-router-dom';
import { Back, Shield } from '@/shared/ui/icons';

export default function PrivacyScreen() {
  const navigate = useNavigate();

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <Shield size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Política de Privacidad
        </div>
      </header>

      <div className="legal">
        <p className="legal-meta">Última actualización: 9 de junio de 2026</p>

        <p>
          En <strong>Recallyah</strong> creemos que tus rutinas, hábitos y notas son tuyos. Esta
          política explica de forma sencilla qué datos guardamos, dónde y para qué.
        </p>

        <h3>Qué datos guardamos</h3>
        <ul>
          <li>
            <strong>Tu cuenta:</strong> el correo electrónico y una versión cifrada de tu
            contraseña, necesarios para iniciar sesión.
          </li>
          <li>
            <strong>Tu contenido:</strong> las rutinas, hábitos, notas, etiquetas y preferencias
            que creás dentro de Recallyah.
          </li>
        </ul>

        <h3>Dónde se guardan</h3>
        <p>
          Tu contenido se guarda en tu cuenta en nuestro servidor para que puedas acceder a él desde
          cualquier dispositivo. Recallyah necesita conexión a internet para funcionar.
        </p>

        <h3>Para qué los usamos</h3>
        <p>
          Únicamente para que Recallyah funcione: autenticarte, guardar y sincronizar tu información.
          <strong> No vendemos ni compartimos tus datos con terceros</strong>, y no usamos analítica
          ni publicidad.
        </p>

        <h3>Tus controles</h3>
        <ul>
          <li>
            Podés <strong>limpiar la copia local</strong> de un dispositivo desde Configuración sin
            perder tus datos de la cuenta.
          </li>
          <li>
            Podés <strong>cerrar sesión</strong> en cualquier momento.
          </li>
          <li>
            Podés <strong>eliminar tu cuenta y todo su contenido</strong> del servidor de forma
            permanente desde <strong>Configuración → Cuenta → Eliminar cuenta</strong>. El borrado
            es inmediato e irreversible. Si preferís, también podés escribirnos a{' '}
            <a href="mailto:recalliaofficial@gmail.com">recalliaofficial@gmail.com</a>.
          </li>
        </ul>

        <h3>Cambios</h3>
        <p>
          Si actualizamos esta política, cambiaremos la fecha de arriba. Te recomendamos revisarla
          de vez en cuando.
        </p>

        <p className="legal-meta">
          Recallyah · app personal de organización · hecha local-first.
        </p>
      </div>
    </div>
  );
}
