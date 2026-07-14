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
        <p className="legal-meta">Última actualización: 14 de julio de 2026</p>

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
          <li>
            <strong>Notificaciones:</strong> si activás avisos, guardamos un identificador del
            dispositivo (token de push) con el único fin de enviarte los avisos que pediste. Se
            elimina cuando cerrás sesión.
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
          <strong> No vendemos tus datos</strong>, y no usamos analítica ni publicidad. El único
          tercero que recibe contenido tuyo es el proveedor de inteligencia artificial, y solo si
          usás el asistente: lo explicamos acá abajo.
        </p>

        <h3>Asistente de inteligencia artificial</h3>
        <p>
          El asistente de Recallyah crea hábitos y rutinas a partir de lo que le escribís o le
          dictás. Para eso, <strong>ese texto y ese audio se envían a OpenAI</strong>, que los
          procesa por nosotros y nos devuelve los hábitos detectados.
        </p>
        <ul>
          <li>
            <strong>Qué se envía:</strong> el texto que escribís en el asistente y el audio de voz
            cuando usás el dictado. Nada más: ni tu correo, ni tu historial, ni tus notas.
          </li>
          <li>
            <strong>Para qué:</strong> exclusivamente para extraer los hábitos y rutinas que vas a
            crear. No se usa para publicidad ni para entrenar modelos con tus datos.
          </li>
          <li>
            <strong>Es tu decisión:</strong> te lo pedimos explícitamente la primera vez que abrís
            el asistente. Si no aceptás, el asistente queda desactivado y{' '}
            <strong>no se envía nada</strong> — el resto de la app funciona igual.
          </li>
          <li>
            <strong>Podés revocarlo cuando querás</strong> desde <strong>Ajustes → Privacidad →
            Asistente de IA</strong>. Al apagarlo, dejamos de enviar contenido de inmediato.
          </li>
        </ul>

        <h3>Pagos</h3>
        <p>
          Las suscripciones a Pro se procesan a través de{' '}
          <strong>Google Play o App Store</strong>.{' '}
          <strong>Nunca vemos ni guardamos los datos de tu tarjeta</strong>: el cobro lo maneja la
          tienda, y a nosotros solo nos llega la confirmación de que tu suscripción está activa.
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
          {/* Sin el enlace a /borrar-cuenta: esa página (DeleteAccountScreen) todavía no
              está en este deploy, y una política que promete una URL que cae en 404 es
              justo lo que Play marca. Vuelve cuando se despliegue la rama completa. */}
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
