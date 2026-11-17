import type { GymContent } from '../content/types';
import { BOARD_URL, waLink } from '../contact';
import { goToPanel } from '../goToPanel';
import { Heading } from '../ui/primitives';
import Icon from '../ui/Icon';

// "Iniciar sesión": la puerta de entrada al panel (Recallyah Board) para quien ya tiene su gimnasio.
// Es un enlace directo a BOARD_URL; las cuentas y contraseñas las entrega Recallyah desde Admin.
export default function Login({ c }: { c: GymContent['login'] }) {
  return (
    <section className="gb-section gb-section--ivory" id="iniciar-sesion">
      <div className="gb-wrap gb-login">
        <div className="gb-login-card gb-rv">
          <Heading t={c} br className="gb-login-title" />
          <p className="gb-login-body">{c.body}</p>
          <ul className="gb-login-points">
            {c.points.map((p) => (
              <li key={p}>
                <Icon name="check" />
                {p}
              </li>
            ))}
          </ul>
          <a className="gb-btn gb-btn--gold gb-btn--lg" href={BOARD_URL} onClick={goToPanel}>
            {c.cta}
            <Icon name="arrow" />
          </a>
          <p className="gb-login-help">
            {c.help}{' '}
            <a href={waLink(c.helpWa)} target="_blank" rel="noreferrer">
              {c.helpCta}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
