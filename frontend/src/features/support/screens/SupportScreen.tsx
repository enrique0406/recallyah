import { Link, useNavigate } from 'react-router-dom';
import { Back, MessageCircle, Lock, FileText, Receipt, Trash } from '@/shared/ui/icons';
import { CONTACTO, QUE_INCLUIR, PROBLEMAS } from '../content';

// Página pública de soporte. A diferencia de los legales no usa LegalDoc: ese
// renderer pinta un documento corrido, y acá lo que importa es que el correo se
// vea de una. Quien abre esto ya tiene un problema; no viene a leer prosa.
//
// Va montada FUERA del gating de sesión (ver main.tsx): las tiendas piden una URL
// de soporte que responda sin instalar la app ni loguearse.
export default function SupportScreen() {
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
          <MessageCircle size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Soporte
        </div>
      </header>

      <div className="sup">
        <section className="sup-contacto">
          <p className="sup-contacto-lead">¿Algo no anda o querés preguntarnos algo? Escribinos.</p>
          <a className="sup-mail" href={`mailto:${CONTACTO}`}>
            {CONTACTO}
          </a>
          <p className="sup-contacto-nota">
            Somos un equipo chico: contestamos lo antes posible, siempre al correo desde el que nos
            escribas.
          </p>
          <p className="sup-incluir-titulo">Para poder ayudarte más rápido, contanos:</p>
          <ul className="sup-incluir">
            {QUE_INCLUIR.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <h3 className="sup-h">Problemas frecuentes</h3>
        <div className="sup-problemas">
          {PROBLEMAS.map(({ q, a }) => (
            <details className="sup-problema" key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>

        <h3 className="sup-h">Tu cuenta y tus datos</h3>
        <p className="sup-p">
          Podés pedir que borremos tu cuenta y todo lo que guardamos de vos, sin instalar la app. El
          asistente de IA se enciende y se apaga cuando quieras desde{' '}
          <strong>Ajustes → Privacidad → Asistente de IA</strong>; si está apagado, no se envía nada
          a ningún proveedor externo.
        </p>
        <nav className="sup-links" aria-label="Cuenta y legales">
          <Link to="/borrar-cuenta">
            <Trash size={16} aria-hidden="true" />
            Borrar mi cuenta
          </Link>
          <Link to="/legal/privacidad">
            <Lock size={16} aria-hidden="true" />
            Política de Privacidad
          </Link>
          <Link to="/legal/terminos">
            <FileText size={16} aria-hidden="true" />
            Términos y Condiciones
          </Link>
          <Link to="/legal/reembolsos">
            <Receipt size={16} aria-hidden="true" />
            Política de Reembolsos
          </Link>
        </nav>
      </div>
    </div>
  );
}
