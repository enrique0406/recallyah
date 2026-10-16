import type { GymContent } from '../content/types';
import { Button, Heading, NoteCard, Shot } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';
import AppPhone from '../../shared/AppPhone';

// Hoja que tapa la franja: captura + titular + cifras, y debajo los módulos.
export default function Overview({ c }: { c: GymContent['overview'] }) {
  return (
    <section className="gb-sheet" id="funciones">
      <div className="gb-card">
        <div className="gb-split">
          <div className="gb-split-visual gb-rv">
            <div className="gb-frame">
              <Shot shot={c.shot} alt={c.shotAlt} />
            </div>
            <AppPhone shot={c.appShot} alt={c.appAlt} className="gb-overview-phone" />
            {c.floats.map((n, i) => (
              <NoteCard key={n.title} note={n} className={`gb-float gb-float--${i + 1}`} />
            ))}
          </div>
          <div className="gb-split-copy gb-rv" style={delay(0.1)}>
            <Heading t={c} className="gb-h-muted" />
            <a className="gb-underline" href={c.link.href}>
              {c.link.label} <Icon name="arrow" />
            </a>
            <dl className="gb-stats">
              {c.stats.map((s) => (
                <div key={s.label}>
                  <dt>{s.value}</dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="gb-modules">
          <h3 className="gb-rv">{c.modulesTitle}</h3>
          <ul>
            {c.modules.map((m, i) => (
              <li key={m.label} className="gb-rv" style={delay(i * 0.04)}>
                <Icon name={m.icon} />
                {m.label}
              </li>
            ))}
          </ul>
          <div className="gb-center gb-rv">
            <Button cta={c.cta} />
          </div>
        </div>
      </div>
    </section>
  );
}
