import type { GymContent } from '../content/types';
import { Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Illustration from '../ui/illustrations';

export default function Benefits({ c }: { c: GymContent['benefits'] }) {
  return (
    <section className="gb-section gb-section--ivory" id="beneficios">
      <Heading t={c} br className="gb-h-center gb-rv" />
      <div className="gb-benefits">
        {c.items.map((b, i) => (
          <article key={b.title} className="gb-rv" style={delay(i * 0.1)}>
            <Illustration name={b.illustration} />
            <h3>{b.title}</h3>
            <p>{b.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
