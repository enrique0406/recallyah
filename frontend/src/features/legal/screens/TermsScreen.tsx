import { useNavigate } from 'react-router-dom';
import { Back, FileText } from '@/shared/ui/icons';

export default function TermsScreen() {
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
          <FileText size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Términos y Condiciones
        </div>
      </header>

      <div className="legal">
        <p className="legal-meta">Última actualización: 14 de julio de 2026</p>

        <p>
          Al usar <strong>Recallyah</strong> aceptás estos términos. Están escritos para ser claros:
          es una app personal de organización para ayudarte con tus rutinas, hábitos y notas.
        </p>

        <h3>Uso de Recallyah</h3>
        <ul>
          <li>
            Recallyah es para <strong>uso personal y no comercial</strong>.
          </li>
          <li>
            Sos responsable de mantener la seguridad de tu cuenta y de la actividad realizada con
            ella.
          </li>
          <li>
            No debés usar Recallyah para fines ilegales ni para almacenar contenido que no te
            pertenezca o que dañe a terceros.
          </li>
        </ul>

        <h3>Tu contenido</h3>
        <p>
          Todo lo que creás en Recallyah es <strong>tuyo</strong>. No reclamamos propiedad sobre tus
          rutinas, hábitos ni notas. Solo procesamos ese contenido para prestarte el servicio
          (guardarlo y sincronizarlo).
        </p>

        <h3>Plan Pro</h3>
        <p>
          El plan gratis permite hasta 10 elementos activos. <strong>Pro es una suscripción
          mensual</strong> que se cobra a través de tu tienda (Google Play o App Store) y se renueva
          sola hasta que la cancelés desde ahí.{' '}
          <strong>Nunca vemos ni guardamos los datos de tu tarjeta.</strong>
        </p>
        <ul>
          <li>
            Al cancelar, seguís siendo Pro <strong>hasta el final del período que ya
            pagaste</strong>. No se cobra de más.
          </li>
          <li>
            Si volvés al plan gratis con más elementos de los que este permite,{' '}
            <strong>no se borra nada</strong>: los que excedan quedan congelados (los ves, conservan
            su historial, sus puntos y su racha) y vuelven solos si retomás Pro. Vos elegís cuáles
            quedan activos.
          </li>
        </ul>

        <h3>Disponibilidad y garantías</h3>
        <p>
          Recallyah se ofrece <strong>"tal cual"</strong>, sin garantías de ningún tipo. Hacemos lo
          posible por mantenerla disponible y tus datos a salvo, pero no podemos garantizar que el
          servicio esté libre de errores o interrupciones. Te recomendamos no depender de ella como
          único respaldo de información crítica.
        </p>

        <h3>Limitación de responsabilidad</h3>
        <p>
          En la medida que la ley lo permita, Recallyah no será responsable por pérdidas de datos ni
          por daños derivados del uso o la imposibilidad de uso de Recallyah.
        </p>

        <h3>Cambios y cierre</h3>
        <p>
          Podemos actualizar estos términos; reflejaremos la fecha arriba. Podés dejar de usar la
          app y <strong>eliminar tu cuenta y todo su contenido</strong> cuando quieras desde{' '}
          <strong>Configuración → Cuenta → Eliminar cuenta</strong>; la eliminación es permanente e
          irreversible. Si lo preferís, también podés escribirnos a{' '}
          <a href="mailto:recalliaofficial@gmail.com">recalliaofficial@gmail.com</a>.
        </p>

        <h3>Contacto</h3>
        <p>
          ¿Dudas sobre estos términos? Escribinos a{' '}
          <a href="mailto:recalliaofficial@gmail.com">recalliaofficial@gmail.com</a>.
        </p>

        <p className="legal-meta">
          Recallyah · app personal de organización · hecha local-first.
        </p>
      </div>
    </div>
  );
}
