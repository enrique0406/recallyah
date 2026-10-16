import logoMark from '@/assets/landing/logo-mark.webp';
import type { GymContent } from '../content/types';
import { Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';

// Lo que reemplaza (correo, pizarra, papel, WhatsApp) → Recallyah Board,
// y la promesa de adaptarse al gimnasio.
export default function Replace({ c }: { c: GymContent['replace'] }) {
  return (
    <section className="gb-section gb-section--ivory gb-replace">
      <div className="gb-wrap">
        <div className="gb-replace-head gb-rv">
          <Heading t={c} />
          <p>{c.sub}</p>
        </div>

        <div className="gb-replace-flow">
          <div className="gb-replace-old gb-rv">
            <span className="gb-replace-cap">{c.oldCaption}</span>
            <ul>
              {c.old.map((o, i) => (
                <li key={o.label} style={delay(i * 0.06)}>
                  <Icon name={o.icon} />
                  <s>{o.label}</s>
                </li>
              ))}
            </ul>
          </div>
          <div className="gb-replace-arrow gb-rv" style={delay(0.15)} aria-hidden="true">
            <Icon name="arrow" />
          </div>
          <div className="gb-replace-new gb-rv" style={delay(0.25)}>
            <img src={logoMark} alt="" width={44} height={53} />
            <strong>{c.newTitle}</strong>
            <p>{c.newText}</p>
          </div>
        </div>

        <div className="gb-adapt gb-rv">
          <div>
            <h3>{c.adapt.title}</h3>
            <p>{c.adapt.text}</p>
          </div>
          <ul>
            {c.adapt.points.map((p) => (
              <li key={p}>
                <Icon name="check" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
