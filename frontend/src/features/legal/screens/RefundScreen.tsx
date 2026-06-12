import { useNavigate } from 'react-router-dom';
import { Back, Receipt } from '@/shared/ui/icons';

export default function RefundScreen() {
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
          <Receipt size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Política de Reembolsos
        </div>
      </header>

      <div className="legal">
        <p className="legal-meta">Última actualización: 11 de junio de 2026</p>

        <p>
          En <strong>Recallyah</strong> queremos que pruebes Pro sin preocupaciones. Esta política
          explica de forma sencilla cuándo podés pedir un reembolso y cómo se gestiona.
        </p>

        <h3>Garantía de 7 días</h3>
        <p>
          Si comprás una suscripción Pro y no es lo que esperabas, podés solicitar el{' '}
          <strong>reembolso completo dentro de los 7 días posteriores a la compra</strong>. Sin
          letra chica: te devolvemos el importe íntegro.
        </p>

        <h3>Cancelación en cualquier momento</h3>
        <p>
          Podés <strong>cancelar tu suscripción cuando quieras</strong>. Al cancelar:
        </p>
        <ul>
          <li>No se te cobra el siguiente período.</li>
          <li>
            Mantenés el <strong>acceso Pro hasta que termine el período ya pagado</strong>.
          </li>
          <li>
            Cuando ese período finaliza, tu cuenta pasa automáticamente al{' '}
            <strong>plan gratuito</strong>, sin perder tus rutinas, hábitos ni notas.
          </li>
        </ul>

        <h3>Cómo solicitar un reembolso</h3>
        <p>
          Escribinos a{' '}
          <a href="mailto:recalliaofficial@gmail.com">recalliaofficial@gmail.com</a> indicando el
          correo de tu cuenta y la fecha de compra. Procesamos las solicitudes que cumplan la
          garantía de 7 días lo antes posible.
        </p>

        <h3>Pagos y procesamiento</h3>
        <p>
          Los pagos de Recallyah son procesados por <strong>Paddle</strong>, que actúa como{' '}
          <em>merchant of record</em> (comerciante registrado) de la transacción. Por eso, los
          reembolsos se <strong>gestionan a través de Paddle</strong>: una vez aprobada tu
          solicitud, el importe se devuelve al mismo medio de pago utilizado en la compra. El tiempo
          de acreditación depende de tu banco o emisor de la tarjeta.
        </p>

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
