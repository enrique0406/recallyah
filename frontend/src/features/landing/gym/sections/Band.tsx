import type { GymContent } from '../content/types';
import Icon from '../ui/Icon';

// Franja con lo que incluye, en cinta continua (se duplica para el bucle).
export default function Band({ c }: { c: GymContent['band'] }) {
  return (
    <section className="gb-band" aria-label={c.title}>
      <h2 className="gb-rv">{c.title}</h2>
      <div className="gb-marquee" aria-hidden="true">
        <div className="gb-marquee-track">
          {[...c.items, ...c.items].map((m, i) => (
            <span key={i}>
              <Icon name={m.icon} />
              {m.label}
            </span>
          ))}
        </div>
      </div>
      <ul className="gb-sr-only">
        {c.items.map((m) => (
          <li key={m.label}>{m.label}</li>
        ))}
      </ul>
    </section>
  );
}
