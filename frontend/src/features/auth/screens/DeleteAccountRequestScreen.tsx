import { CONTACTO } from '@/features/legal/content';
import './auth.css';

// Página PÚBLICA de borrado de cuenta para el deploy "solo landing" (WAITLIST_ONLY).
//
// Google Play (Data Safety) exige una URL donde cualquiera pueda pedir el borrado SIN
// instalar la app. La versión completa (DeleteAccountScreen) hace login y borra en el
// acto, pero necesita el backend — y en el deploy de landing el frontend resuelve la
// base del API a `/api` RELATIVO, o sea las funciones de Vercel, que sólo tienen
// /api/whitelist. Ahí el formulario carga con 200 y falla al enviarse: peor que un 404,
// porque el revisor ve una página que parece funcionar.
//
// Así que mientras la web sea sólo landing, esta URL responde con un canal que NO
// depende del backend: un correo. Cuando la app web salga, /borrar-cuenta vuelve a
// DeleteAccountScreen (ya está en el bloque de rutas standalone de main.tsx) y esta
// página deja de usarse.
//
// El correo sale de CONTACTO (features/legal/content): una sola fuente para la política
// y para acá. Si cambia, cambia en un solo lugar.

const ASUNTO = 'Solicitud de borrado de cuenta';
const CUERPO = [
  'Quiero borrar mi cuenta de Recallyah y todo su contenido.',
  '',
  'Envío este correo desde la misma dirección con la que me registré.',
].join('\n');

const mailto = `mailto:${CONTACTO}?subject=${encodeURIComponent(ASUNTO)}&body=${encodeURIComponent(CUERPO)}`;

export default function DeleteAccountRequestScreen() {
  return (
    <main className="token-page">
      <section className="token-card">
        <div className="auth-brand">
          <img src="/logo.png" alt="" />
          <span>Recallyah</span>
        </div>

        <div className="token-icon">🗑️</div>
        <h1 className="auth-title">Eliminar tu cuenta</h1>
        <p className="auth-subtitle">
          Podés pedir que borremos tu cuenta y todo su contenido, sin instalar nada.
        </p>

        <div className="legal" style={{ textAlign: 'left' }}>
          <p>
            <strong>Cómo se pide:</strong> escribinos a <a href={mailto}>{CONTACTO}</a> desde{' '}
            <strong>la misma dirección de correo con la que te registraste</strong>. Eso es lo que
            nos permite confirmar que la cuenta es tuya: sin esa comprobación, cualquiera podría
            pedir el borrado de la cuenta de otro escribiendo su correo.
          </p>
          <p>
            <strong>Qué se borra:</strong> tu cuenta, tus rutinas, hábitos, notas, etiquetas,
            historial de completados, puntos, racha y tus recordatorios. Todo, de forma permanente.
          </p>
          <p>
            <strong>Las copias de seguridad:</strong> el borrado es inmediato en nuestra base de
            datos. Guardamos copias de seguridad diarias para poder recuperar el servicio si el
            servidor falla, y esas copias se rotan solas: como mucho a los <strong>14 días</strong>{' '}
            no queda rastro tuyo en ninguna.
          </p>
          <p>
            <strong>Si tenés la app instalada:</strong> es más rápido desde{' '}
            <strong>Ajustes → Cuenta → Eliminar cuenta</strong>. Ahí el borrado es inmediato y no
            hace falta escribirnos.
          </p>
        </div>

        <a className="auth-submit" href={mailto} style={{ display: 'block', textAlign: 'center' }}>
          Escribir para eliminar mi cuenta
        </a>

        <p className="legal-meta">
          Si tu cliente de correo no se abre solo, escribinos a mano a <strong>{CONTACTO}</strong>.
        </p>
      </section>
    </main>
  );
}
