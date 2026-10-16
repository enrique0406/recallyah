import type { GymContent } from '../content/types';
import { Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';

export default function Steps({ c }: { c: GymContent['steps'] }) {
  return (
    <section className="gb-section gb-section--sand" id="empezar">
      <div className="gb-wrap">
        <Heading t={c} br className="gb-h-center gb-rv" />
        <ol className="gb-steps">
          {c.items.map((s, i) => (
            <li key={s.title} className="gb-rv" style={delay(i * 0.1)}>
              <span className="gb-steps-n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
